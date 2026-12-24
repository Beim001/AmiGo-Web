import { env } from 'cloudflare:test';
import { beforeAll, describe, expect, it } from 'vitest';
import { Client, client, verifiedAccount } from './client';

describe('社交动态墙发布与读取', () => {
  it('未登录与未验证邮箱账号不能发帖，但可以只读浏览公开动态', async () => {
    const guest = client();
    const unverified = client();
    await unverified.req('POST', '/api/auth/register', {
      email: 'unverified-feed@example.com',
      password: 'secret123',
      displayName: '未验证玩家',
    });

    expect((await guest.req('POST', '/api/posts', { text: '游客发帖' })).status).toBe(401);
    expect((await unverified.req('POST', '/api/posts', { text: '未验证发帖' })).status).toBe(403);

    const guestRead = await guest.req('GET', '/api/posts');
    expect(guestRead.status).toBe(200);
    expect(guestRead.data.canPost).toBe(false);
    expect(guestRead.data.admin).toBe(false);

    const unverifiedRead = await unverified.req('GET', '/api/posts');
    expect(unverifiedRead.status).toBe(200);
    expect(unverifiedRead.data.canPost).toBe(false);
  });

  it('发帖身份完全由服务器认定，忽略客户端伪造字段，且不暴露私密信息', async () => {
    const author = await verifiedAccount('real-author@example.com');
    const created = await author.req('POST', '/api/posts', {
      text: '今天在卡罗尼亚帝国买下第一套房子！<script>alert(1)</script>',
      authorId: 'fake-user-id',
      authorName: '冒充官方',
      gameYear: 1888,
      gameMonth: 6,
      eventCategory: 'wealth',
      eventSummary: '购入房产「红砖公寓」',
    });

    expect(created.status).toBe(201);
    expect(created.data.post).toMatchObject({
      authorId: author.uid,
      authorName: 'real-author',
      text: '今天在卡罗尼亚帝国买下第一套房子！<script>alert(1)</script>',
      gameYear: 1888,
      gameMonth: 6,
      eventCategory: 'wealth',
      eventSummary: '购入房产「红砖公寓」',
      isMine: true,
    });
    expect(created.data.post).not.toHaveProperty('email');
    expect(created.data.post).not.toHaveProperty('password_hash');

    const viewer = await verifiedAccount();
    const list = await viewer.req('GET', '/api/posts');
    const found = list.data.posts.find((p: { id: string }) => p.id === created.data.post.id);
    expect(found).toBeDefined();
    expect(found.isMine).toBe(false);
    expect(found).not.toHaveProperty('email');
  });

  it('拒绝非法正文、敏感词、不完整的游戏年月和非法游标', async () => {
    const u = await verifiedAccount();
    expect((await u.req('POST', '/api/posts', { text: '   ' })).status).toBe(400);
    expect((await u.req('POST', '/api/posts', { text: 'x'.repeat(281) })).status).toBe(400);

    const sensitive = await u.req('POST', '/api/posts', { text: '低价卖金加微信' });
    expect(sensitive.status).toBe(400);
    expect(sensitive.data.code).toBe('SENSITIVE_CONTENT');

    const badDate = await u.req('POST', '/api/posts', { text: '测试', gameYear: 1890 });
    expect(badDate.status).toBe(400);
    expect(badDate.data.code).toBe('INVALID_GAME_DATE');

    const badCursor = await u.req('GET', '/api/posts?cursor=not-a-valid-cursor');
    expect(badCursor.status).toBe(400);
  });

  it('复合游标分页在同一毫秒多条动态下不重复、不遗漏', async () => {
    const u = await verifiedAccount();
    const baseTime = Date.now() + 100_000;
    const ids = ['same-ms-a', 'same-ms-b', 'same-ms-c', 'same-ms-d'];
    for (const id of ids) {
      await env.DB.prepare(
        `INSERT INTO social_posts (id, author_id, author_name, text, visibility, hidden, created_at)
         VALUES (?, ?, 'pager', ?, 'public', 0, ?)`,
      )
        .bind(id, u.uid, `内容 ${id}`, baseTime)
        .run();
    }

    const p1 = await u.req('GET', '/api/posts?limit=2');
    expect(p1.status).toBe(200);
    expect(p1.data.posts.map((p: { id: string }) => p.id)).toEqual(['same-ms-d', 'same-ms-c']);
    expect(p1.data.nextCursor).toBeTruthy();

    const p2 = await u.req('GET', `/api/posts?limit=2&cursor=${encodeURIComponent(p1.data.nextCursor)}`);
    expect(p2.status).toBe(200);
    expect(p2.data.posts.map((p: { id: string }) => p.id)).toEqual(['same-ms-b', 'same-ms-a']);
  });

  it('发帖过于频繁时触发 10 分钟限流', async () => {
    const u = await verifiedAccount();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await u.req('POST', '/api/posts', { text: `连发动态 #${i}` })).status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 201)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});

describe('动态删除、举报与管理员审核', () => {
  let admin: Client;
  beforeAll(async () => {
    admin = await verifiedAccount('admin@example.com');
  });

  it('作者本人和管理员可以删帖，其他玩家无权删除', async () => {
    const author = await verifiedAccount();
    const other = await verifiedAccount();

    const ownPost = (await author.req('POST', '/api/posts', { text: '作者自删测试' })).data.post;
    expect((await other.req('DELETE', `/api/posts/${ownPost.id}`)).status).toBe(403);
    expect((await author.req('DELETE', `/api/posts/${ownPost.id}`)).status).toBe(200);
    expect((await author.req('DELETE', `/api/posts/${ownPost.id}`)).status).toBe(404);

    const modPost = (await author.req('POST', '/api/posts', { text: '管理员删除测试' })).data.post;
    expect((await admin.req('DELETE', `/api/posts/${modPost.id}`)).status).toBe(200);
  });

  it('不能举报自己的动态，重复举报更新记录；非管理员无法访问审核接口', async () => {
    const author = await verifiedAccount();
    const reporter = await verifiedAccount();
    const post = (await author.req('POST', '/api/posts', { text: '待举报动态' })).data.post;

    const selfReport = await author.req('POST', `/api/posts/${post.id}/report`, { reason: 'spam' });
    expect(selfReport.status).toBe(400);
    expect(selfReport.data.code).toBe('CANNOT_REPORT_OWN_POST');

    expect((await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'invalid' })).status).toBe(400);
    expect((await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'spam' })).status).toBe(200);
    expect((await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'harassment' })).status).toBe(200);

    expect((await reporter.req('GET', '/api/admin/posts/reports')).status).toBe(403);
    expect((await reporter.req('POST', '/api/admin/posts/moderate', { postId: post.id, action: 'hide' })).status).toBe(403);

    const queue = await admin.req('GET', '/api/admin/posts/reports');
    expect(queue.status).toBe(200);
    const entry = queue.data.list.find((r: { id: string }) => r.id === post.id);
    expect(entry).toMatchObject({ id: post.id, reports: 1, reasons: ['harassment'], hidden: false });
  });

  it('管理员可以隐藏、恢复、驳回举报和彻底删除动态', async () => {
    const author = await verifiedAccount();
    const reporter = await verifiedAccount();
    const post = (await author.req('POST', '/api/posts', { text: '审核流转测试动态' })).data.post;

    await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'inappropriate' });

    // 隐藏后从公开动态流消失，但仍在审核列表里显示为已隐藏
    expect((await admin.req('POST', '/api/admin/posts/moderate', { postId: post.id, action: 'hide' })).status).toBe(200);
    const afterHide = await reporter.req('GET', '/api/posts');
    expect(afterHide.data.posts.some((p: { id: string }) => p.id === post.id)).toBe(false);
    expect((await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'spam' })).status).toBe(404);

    const queueAfterHide = await admin.req('GET', '/api/admin/posts/reports');
    expect(queueAfterHide.data.list.find((r: { id: string }) => r.id === post.id)).toMatchObject({
      hidden: true,
      reports: 0,
    });

    // 恢复后重新出现在公开列表，且退出待审核列表
    expect((await admin.req('POST', '/api/admin/posts/moderate', { postId: post.id, action: 'unhide' })).status).toBe(200);
    const afterUnhide = await reporter.req('GET', '/api/posts');
    expect(afterUnhide.data.posts.some((p: { id: string }) => p.id === post.id)).toBe(true);
    const queueAfterUnhide = await admin.req('GET', '/api/admin/posts/reports');
    expect(queueAfterUnhide.data.list.some((r: { id: string }) => r.id === post.id)).toBe(false);

    // 再次举报后驳回，帖子保留且退出待审核列表；驳回后同一玩家再次举报可重新进入审核队列
    await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'other' });
    expect((await admin.req('POST', '/api/admin/posts/moderate', { postId: post.id, action: 'dismiss' })).status).toBe(200);
    const queueAfterDismiss = await admin.req('GET', '/api/admin/posts/reports');
    expect(queueAfterDismiss.data.list.some((r: { id: string }) => r.id === post.id)).toBe(false);

    await reporter.req('POST', `/api/posts/${post.id}/report`, { reason: 'spam' });
    const queueReopened = await admin.req('GET', '/api/admin/posts/reports');
    expect(queueReopened.data.list.find((r: { id: string }) => r.id === post.id)).toMatchObject({
      reports: 1,
      reasons: ['spam'],
    });

    // 管理员彻底删除后级联清理举报记录
    expect((await admin.req('POST', '/api/admin/posts/moderate', { postId: post.id, action: 'delete' })).status).toBe(200);
    expect((await admin.req('POST', '/api/admin/posts/moderate', { postId: post.id, action: 'hide' })).status).toBe(404);
    const remainingReports = await env.DB.prepare('SELECT COUNT(*) AS n FROM social_post_reports WHERE post_id = ?')
      .bind(post.id)
      .first<{ n: number }>();
    expect(remainingReports?.n).toBe(0);
  });

  it('多用户举报同一动态时聚合计数，每小时举报超出上限触发限流', async () => {
    const author = await verifiedAccount();
    const r1 = await verifiedAccount();
    const r2 = await verifiedAccount();
    const post = (await author.req('POST', '/api/posts', { text: '多人举报测试' })).data.post;

    await r1.req('POST', `/api/posts/${post.id}/report`, { reason: 'spam' });
    await r2.req('POST', `/api/posts/${post.id}/report`, { reason: 'harassment' });

    const queue = await admin.req('GET', '/api/admin/posts/reports');
    const row = queue.data.list.find((x: { id: string }) => x.id === post.id);
    expect(row.reports).toBe(2);
    expect(new Set(row.reasons)).toEqual(new Set(['spam', 'harassment']));

    const limitUser = await verifiedAccount();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await limitUser.req('POST', `/api/posts/${post.id}/report`, { reason: 'other' })).status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
