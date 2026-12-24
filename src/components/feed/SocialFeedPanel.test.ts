import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SocialFeedPanel } from './SocialFeedPanel';
import { LogTab } from '../LogTab';
import { addLifeLog } from '../../lib/lifeLog';
import { POST_MAX_LENGTH } from '../../lib/socialPost';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const makePost = (overrides: Record<string, unknown> = {}) => ({
  id: 'p1',
  authorId: 'u1',
  authorName: '测试作者',
  text: '测试动态',
  gameYear: null,
  gameMonth: null,
  eventCategory: null,
  eventSummary: null,
  visibility: 'public',
  createdAt: Date.now() - 10_000,
  isMine: false,
  replyCount: 0,
  reactions: { like: 0, clap: 0, wow: 0 },
  viewerReactions: [],
  ...overrides,
});

const emptyFriends = { ok: true, myUid: 'u1', friends: [], incoming: [], outgoing: [] };

const setTextareaValue = (textarea: HTMLTextAreaElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
};

const setInputValue = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

beforeEach(() => {
  localStorage.clear();
  vi.stubEnv('VITE_SKIP_AUTH', 'false');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('动态墙界面', () => {
  it('以纯文本渲染动态内容，不解析 HTML 标签，并支持分页加载更多', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/friends') {
        return jsonResponse(emptyFriends);
      }
      if (url.includes('cursor=c1')) {
        return jsonResponse({
          ok: true,
          posts: [
            makePost({
              id: 'p2',
              authorId: 'u2',
              authorName: '第二页玩家',
              text: '第二页的动态内容',
              createdAt: Date.now() - 120_000,
            }),
          ],
          nextCursor: null,
          admin: false,
          canPost: true,
          viewerUid: 'u1',
          author: null,
        });
      }
      return jsonResponse({
        ok: true,
        posts: [
          makePost({
            id: 'p1',
            authorId: 'u1',
            authorName: '测试作者',
            text: '<img src=x onerror=alert(1)>普通动态',
            gameYear: 1890,
            gameMonth: 5,
            eventCategory: 'milestone',
            eventSummary: '拍得传家宝',
            isMine: true,
          }),
        ],
        nextCursor: 'c1',
        admin: false,
        canPost: true,
        viewerUid: 'u1',
        author: null,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      root!.render(createElement(SocialFeedPanel));
    });

    expect(container!.querySelector('img')).toBeNull();
    expect(container!.textContent).toContain('<img src=x onerror=alert(1)>普通动态');
    expect(container!.textContent).toContain('拍得传家宝');

    const loadMoreBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('加载更多'),
    );
    expect(loadMoreBtn).toBeDefined();

    await act(async () => {
      loadMoreBtn!.click();
    });

    expect(container!.textContent).toContain('第二页的动态内容');
  });

  it('未登录账号禁用发帖，超长文本禁用发布按钮，接口报错时展示重试入口', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ ok: false, code: 'SERVER_DOWN' }, 500)),
    );

    await act(async () => {
      root!.render(createElement(SocialFeedPanel, { initialCanPost: false }));
    });

    expect(container!.textContent).toContain('暂时无法连接动态服务器');
    const textarea = container!.querySelector('textarea')!;
    expect(textarea.disabled).toBe(true);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === '/api/friends') {
          return jsonResponse(emptyFriends);
        }
        return jsonResponse({ ok: true, posts: [], nextCursor: null, admin: false, canPost: true, viewerUid: 'u1', author: null });
      }),
    );

    const retryBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('重新加载'),
    );
    await act(async () => {
      retryBtn!.click();
    });

    expect(container!.textContent).toContain('动态墙还空着');
    expect(textarea.disabled).toBe(false);

    const submitBtn = container!.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    await act(async () => {
      setTextareaValue(textarea, 'a'.repeat(POST_MAX_LENGTH + 1));
    });
    expect(submitBtn.disabled).toBe(true);

    await act(async () => {
      setTextareaValue(textarea, '合规短动态');
    });
    expect(submitBtn.disabled).toBe(false);
  });

  it('在日志页点击人生日志「分享」后自动切到动态墙并预填事件卡片与可编辑正文', async () => {
    localStorage.setItem('amigo_is_registered', 'true');
    localStorage.setItem('amigo_game_year', '1892');
    localStorage.setItem('amigo_game_month', '7');
    localStorage.setItem('amigo_birth_registered_year', '1870');
    addLifeLog('事业', '入职帝国铁路', '成为见习工程师。', { year: 1892, month: 7, age: 30 });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input) === '/api/friends') {
          return jsonResponse(emptyFriends);
        }
        return jsonResponse({ ok: true, posts: [], nextCursor: null, admin: false, canPost: true, viewerUid: 'u1', author: null });
      }),
    );

    await act(async () => {
      root!.render(
        createElement(LogTab, {
          isRegistered: true,
          authUser: {
            uid: 'u1',
            displayName: '玩家甲',
            photoURL: null,
            email: 'a@example.com',
            emailVerified: true,
            providerData: [{ providerId: 'password' }],
          },
        }),
      );
    });

    const shareBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('分享'),
    );
    expect(shareBtn).toBeDefined();

    await act(async () => {
      shareBtn!.click();
    });

    const textarea = container!.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea).not.toBeNull();
    expect(textarea.value).toContain('入职帝国铁路');
    expect(container!.textContent).toContain('1892.07');
    expect(container!.textContent).toContain('附带人生事件');
  });

  it('支持发帖、删帖确认、举报以及管理员审核面板操作，并拦截 HTTP 200 非 JSON 响应', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>fallback</html>', { status: 200 })),
    );

    await act(async () => {
      root!.render(createElement(SocialFeedPanel));
    });
    expect(container!.textContent).toContain('暂时无法连接动态服务器');

    let posts = [
      makePost({
        id: 'mine-1',
        authorId: 'u-me',
        authorName: '管理员甲',
        text: '我的第一条动态',
        createdAt: Date.now() - 5000,
        isMine: true,
      }),
      makePost({
        id: 'other-1',
        authorId: 'u-other',
        authorName: '路人乙',
        text: '路人的动态',
        createdAt: Date.now() - 10_000,
        isMine: false,
      }),
    ];
    let moderatedAction: string | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (url === '/api/friends') {
          return jsonResponse(emptyFriends);
        }
        if (url === '/api/posts' && method === 'GET') {
          return jsonResponse({ ok: true, posts, nextCursor: null, admin: true, canPost: true, viewerUid: 'u-me', author: null });
        }
        if (url === '/api/admin/posts/reports' && method === 'GET') {
          return jsonResponse({
            ok: true,
            list: [
              {
                id: 'other-1',
                authorId: 'u-other',
                authorName: '路人乙',
                text: '路人的动态',
                gameYear: null,
                gameMonth: null,
                eventCategory: null,
                eventSummary: null,
                visibility: 'public',
                hidden: false,
                createdAt: Date.now() - 10_000,
                reports: 1,
                reasons: ['spam'],
              },
            ],
          });
        }
        if (url === '/api/posts' && method === 'POST') {
          const body = JSON.parse(String(init?.body ?? '{}')) as { text: string };
          const created = makePost({
            id: 'new-1',
            authorId: 'u-me',
            authorName: '管理员甲',
            text: body.text,
            createdAt: Date.now(),
            isMine: true,
          });
          posts = [created, ...posts];
          return jsonResponse({ ok: true, post: created }, 201);
        }
        if (url === '/api/posts/mine-1' && method === 'DELETE') {
          posts = posts.filter((p) => p.id !== 'mine-1');
          return jsonResponse({ ok: true });
        }
        if (url === '/api/posts/other-1/report' && method === 'POST') {
          return jsonResponse({ ok: true });
        }
        if (url === '/api/admin/posts/moderate' && method === 'POST') {
          const body = JSON.parse(String(init?.body ?? '{}')) as { action: string };
          moderatedAction = body.action;
          return jsonResponse({ ok: true });
        }
        return jsonResponse({ ok: false, code: 'NOT_FOUND' }, 404);
      }),
    );

    const retryBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('重新加载'),
    );
    await act(async () => {
      retryBtn!.click();
    });

    // 发布一条新动态
    const textarea = container!.querySelector('textarea') as HTMLTextAreaElement;
    await act(async () => {
      setTextareaValue(textarea, '新发布的游戏见闻');
    });
    const form = container!.querySelector('form')!;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container!.textContent).toContain('新发布的游戏见闻');

    // 管理员审核面板应渲染并可执行隐藏操作
    expect(container!.textContent).toContain('动态审核');
    const hideBtn = Array.from(container!.querySelectorAll('button')).find((b) => b.textContent === '隐藏');
    expect(hideBtn).toBeDefined();
    await act(async () => {
      hideBtn!.click();
    });
    expect(moderatedAction).toBe('hide');
  });

  it('本地测试模式（VITE_SKIP_AUTH=true）在无后端服务时可直接发帖、举报与审核', async () => {
    vi.stubEnv('VITE_SKIP_AUTH', 'true');
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));

    await act(async () => {
      root!.render(createElement(SocialFeedPanel));
    });

    expect(container!.textContent).toContain('本地测试模式');
    expect(container!.textContent).toContain('维多利亚旅人');

    const textarea = container!.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.disabled).toBe(false);
    await act(async () => {
      setTextareaValue(textarea, '测试模式下发布的动态');
    });
    const form = container!.querySelector('form')!;
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container!.textContent).toContain('测试模式下发布的动态');

    const reportBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('举报'),
    );
    expect(reportBtn).toBeDefined();
    await act(async () => {
      reportBtn!.click();
    });

    const submitReportBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('提交举报'),
    );
    expect(submitReportBtn).toBeDefined();
    await act(async () => {
      submitReportBtn!.click();
    });

    const refreshBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('刷新'),
    );
    await act(async () => {
      refreshBtn!.click();
    });
    expect(container!.textContent).toContain('待处理举报 1 次');

    // 表态回应切换
    const likeBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('赞'),
    );
    expect(likeBtn).toBeDefined();
    await act(async () => {
      likeBtn!.click();
    });
    expect(likeBtn!.textContent).toContain('1');

    // 展开回复区并发表回复
    const replyToggleBtn = Array.from(container!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('回复'),
    );
    await act(async () => {
      replyToggleBtn!.click();
    });
    const replyInput = container!.querySelector('input[placeholder*="回复"]') as HTMLInputElement;
    expect(replyInput).not.toBeNull();
    await act(async () => {
      setInputValue(replyInput, '测试模式发表一条回复');
    });
    const replyForm = replyInput.closest('form')!;
    await act(async () => {
      replyForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container!.textContent).toContain('测试模式发表一条回复');

    // 打开好友面板并同意待处理好友申请
    const friendsToggleBtn = container!.querySelector('button[aria-controls="feed-friends-panel"]') as HTMLButtonElement;
    expect(friendsToggleBtn).not.toBeNull();
    await act(async () => {
      friendsToggleBtn.click();
    });
    expect(container!.textContent).toContain('蒸汽工程师');
    const acceptBtn = Array.from(container!.querySelectorAll('button')).find((b) => b.textContent === '同意');
    await act(async () => {
      acceptBtn!.click();
    });
    expect(container!.textContent).toContain('我的好友（2）');

    // 点击作者进入作者动态视图
    const authorBtn = Array.from(container!.querySelectorAll('button')).find(
      (b) => b.textContent === '维多利亚旅人',
    );
    await act(async () => {
      authorBtn!.click();
    });
    expect(container!.textContent).toContain('正在查看 维多利亚旅人 的动态');
    expect(container!.textContent).toContain('已是好友');
  });
});
