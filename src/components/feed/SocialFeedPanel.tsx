import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AuthError } from '../../lib/authClient';
import {
  createPost,
  deletePost,
  fetchPostReports,
  fetchPosts,
  isDevMockFeedEnabled,
  moderatePost,
  reportPost,
  translateFeedError,
  type SocialPost,
  type SocialPostReportRow,
} from '../../lib/feedClient';
import {
  POST_REPORT_REASONS,
  type CreatePostInput,
  type PostModerateAction,
  type PostReportReason,
} from '../../lib/socialPost';
import { FeedModerationPanel } from './FeedModerationPanel';
import { PostComposer, type PendingShareDraft } from './PostComposer';

export interface SocialFeedPanelProps {
  /** 从人生日志点击「分享」带入的草稿 */
  pendingShare?: PendingShareDraft | null;
  /** 本地先验判断当前账号是否有权发帖，最终以服务端响应为准 */
  initialCanPost?: boolean;
  /** 当前账号身份变化标识，切换账号或完成验证时触发动态墙重新拉取 */
  authKey?: string;
  onClearPendingShare?: () => void;
}

const formatGameDate = (year: number, month: number) => `${year}.${month < 10 ? `0${month}` : month}`;

/**
 * 公开异步动态墙：展示分页动态、发帖与分享审阅、删帖、举报及管理员审核面板。
 */
export const SocialFeedPanel: React.FC<SocialFeedPanelProps> = ({
  pendingShare,
  initialCanPost = false,
  authKey = '',
  onClearPendingShare,
}) => {
  const { t, i18n } = useTranslation('feed');
  const { t: tLog } = useTranslation('log');

  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [canPost, setCanPost] = useState(initialCanPost);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<PostReportReason>('spam');
  const [submittingReportId, setSubmittingReportId] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<string[]>([]);

  const [reports, setReports] = useState<SocialPostReportRow[] | null>(null);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadReports = useCallback(async (expectedSeq?: number) => {
    try {
      const list = await fetchPostReports();
      if (expectedSeq !== undefined && expectedSeq !== requestSeqRef.current) {
        return;
      }
      setReports(list);
    } catch (err) {
      if (expectedSeq !== undefined && expectedSeq !== requestSeqRef.current) {
        return;
      }
      console.warn('[动态墙] 读取待审核举报失败', err);
      setNotice(t('admin.loadFailed'));
    }
  }, [t]);

  const loadInitial = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setLoadingMore(false);
    setLoadError(null);
    try {
      const page = await fetchPosts();
      if (seq !== requestSeqRef.current) {
        return;
      }
      setPosts(page.posts);
      setNextCursor(page.nextCursor);
      setCanPost(page.canPost);
      setAdmin(page.admin);
      if (page.admin) {
        await loadReports(seq);
      } else {
        setReports(null);
      }
    } catch (err) {
      if (seq !== requestSeqRef.current) {
        return;
      }
      console.warn('[动态墙] 读取动态失败', err);
      setLoadError(t('loadFailed'));
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [loadReports, t]);

  useEffect(() => {
    setCanPost(initialCanPost);
  }, [initialCanPost]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial, authKey]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) {
      return;
    }
    const seq = requestSeqRef.current;
    setLoadingMore(true);
    try {
      const page = await fetchPosts(nextCursor);
      if (seq !== requestSeqRef.current) {
        return;
      }
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const appended = page.posts.filter((p) => !seen.has(p.id));
        return [...prev, ...appended];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (seq !== requestSeqRef.current) {
        return;
      }
      console.warn('[动态墙] 加载更多失败', err);
      setNotice(translateFeedError(err));
    } finally {
      if (seq === requestSeqRef.current) {
        setLoadingMore(false);
      }
    }
  };

  const handlePublish = async (input: CreatePostInput) => {
    const created = await createPost(input);
    setPosts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
    setNotice(null);
  };

  const handleDelete = async (postId: string) => {
    setDeletingId(postId);
    setNotice(null);
    try {
      await deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setConfirmDeleteId(null);
      setNotice(t('actions.deleted'));
      if (admin) {
        void loadReports();
      }
    } catch (err) {
      console.warn('[动态墙] 删除动态失败', postId, err);
      setNotice(translateFeedError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitReport = async (postId: string) => {
    setSubmittingReportId(postId);
    setNotice(null);
    try {
      await reportPost(postId, reportReason);
      setReportedIds((prev) => (prev.includes(postId) ? prev : [...prev, postId]));
      setReportingId(null);
      setNotice(t('actions.reportSuccess'));
      if (admin) {
        void loadReports(requestSeqRef.current);
      }
    } catch (err) {
      console.warn('[动态墙] 举报动态失败', postId, err);
      setNotice(translateFeedError(err));
    } finally {
      setSubmittingReportId(null);
    }
  };

  const handleModerate = async (postId: string, action: PostModerateAction) => {
    setModeratingId(postId);
    setNotice(null);
    try {
      await moderatePost(postId, action);
      if (action === 'hide') {
        setNotice(t('admin.hiddenNotice'));
      } else if (action === 'unhide') {
        setNotice(t('admin.unhiddenNotice'));
      } else if (action === 'delete') {
        setNotice(t('admin.deletedNotice'));
      } else {
        setNotice(t('admin.dismissedNotice'));
      }
      await loadInitial();
    } catch (err) {
      console.warn('[动态墙] 审核操作失败', postId, action, err);
      setNotice(translateFeedError(err));
      if (err instanceof AuthError && err.code === 'NOT_FOUND') {
        await loadInitial();
      }
    } finally {
      setModeratingId(null);
    }
  };

  const formatTimestamp = (ms: number): string => {
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) {
      return t('time.justNow');
    }
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) {
      return t('time.minutesAgo', { count: diffMin });
    }
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) {
      return t('time.hoursAgo', { count: diffHour });
    }
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 7) {
      return t('time.daysAgo', { count: diffDay });
    }
    return new Date(ms).toLocaleDateString(i18n.resolvedLanguage || 'zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const devMockMode = isDevMockFeedEnabled();

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        {devMockMode ? (
          <span className="text-[10px] font-black text-amber-300 bg-[#1b1c25] border border-amber-500/50 rounded-lg px-2 py-1">
            {t('devMockBadge')}
          </span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => void loadInitial()}
          disabled={loading}
          className="text-gray-300 hover:text-white flex items-center gap-1 text-[11px] font-black bg-[#2d2f3d] border-2 border-black rounded-lg px-2.5 py-1 shadow-[0_2px_0_#000] active:translate-y-0.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin text-yellow-400' : ''} />
          {t('refresh')}
        </button>
      </div>

      <PostComposer
        canPost={canPost}
        pendingShare={pendingShare}
        onPublish={handlePublish}
        onClearPendingShare={onClearPendingShare}
      />

      {notice && (
        <div className="text-center text-xs font-bold text-amber-300 bg-[#1b1c25] border-2 border-black rounded-xl px-3 py-2">
          {notice}
        </div>
      )}

      {loading && (
        <div className="text-center text-gray-400 text-xs font-bold py-6">{t('loading')}</div>
      )}

      {!loading && loadError && (
        <div className="bg-[#2d2f3d] border-2 border-black rounded-xl p-4 text-center space-y-2.5 shadow-[0_3px_0_#000]">
          <p className="text-xs font-bold text-gray-300">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadInitial()}
            className="px-3 py-1 rounded-lg border-2 border-black bg-yellow-400 text-black text-xs font-black shadow-[0_2px_0_#000] cursor-pointer"
          >
            {t('retry')}
          </button>
        </div>
      )}

      {!loading && !loadError && posts.length === 0 && (
        <div className="bg-[#2d2f3d] border-2 border-black rounded-xl p-5 text-center text-gray-400 text-xs font-bold shadow-[0_3px_0_#000]">
          {t('empty')}
        </div>
      )}

      {!loading && !loadError && posts.length > 0 && (
        <div className="space-y-3">
          {posts.map((post) => {
            const canDelete = post.isMine || admin;
            const canReport = canPost && !post.isMine;
            const alreadyReported = reportedIds.includes(post.id);
            const hasEventMeta =
              post.eventSummary !== null ||
              post.eventCategory !== null ||
              (post.gameYear !== null && post.gameMonth !== null);

            return (
              <article
                key={post.id}
                className="bg-[#2d2f3d] border-2 border-black rounded-xl p-3 shadow-[0_4px_0_#000] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-white font-black text-xs truncate">{post.authorName}</span>
                    {post.isMine && (
                      <span className="text-[10px] font-black bg-yellow-400 text-black px-1.5 py-0.5 rounded border border-black shrink-0">
                        {t('meBadge')}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-gray-400 shrink-0">
                    {formatTimestamp(post.createdAt)}
                  </span>
                </div>

                {hasEventMeta && (
                  <div className="bg-[#21232e] border border-black rounded-lg px-2.5 py-1.5 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Sparkles size={11} className="text-yellow-400 shrink-0" />
                      {post.gameYear !== null && post.gameMonth !== null && (
                        <span className="text-[10px] font-black text-yellow-300 font-mono">
                          {formatGameDate(post.gameYear, post.gameMonth)}
                        </span>
                      )}
                      {post.eventCategory && (
                        <span className="text-[10px] font-black text-white bg-[#4c3266] px-1.5 py-0.5 rounded border border-black">
                          {tLog(`categories.${post.eventCategory}`)}
                        </span>
                      )}
                    </div>
                    {post.eventSummary && (
                      <p className="text-[11px] font-bold text-gray-300 break-words">{post.eventSummary}</p>
                    )}
                  </div>
                )}

                <p className="text-gray-100 font-bold text-xs leading-relaxed whitespace-pre-wrap break-words">
                  {post.text}
                </p>

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-black/30">
                  {canDelete && (
                    confirmDeleteId === post.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === post.id}
                          onClick={() => void handleDelete(post.id)}
                          className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-rose-600 text-white cursor-pointer disabled:opacity-50"
                        >
                          {t('actions.confirmDelete')}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === post.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-[#3b3c4d] text-gray-200 cursor-pointer"
                        >
                          {t('actions.cancel')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(post.id);
                          setReportingId(null);
                        }}
                        className="text-[10px] font-black text-gray-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={12} />
                        {t('actions.delete')}
                      </button>
                    )
                  )}

                  {canReport && (
                    alreadyReported ? (
                      <span className="text-[10px] font-bold text-gray-500">{t('actions.reported')}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (reportingId === post.id) {
                            setReportingId(null);
                          } else {
                            setReportingId(post.id);
                            setReportReason('spam');
                            setConfirmDeleteId(null);
                          }
                        }}
                        className="text-[10px] font-black text-gray-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Flag size={12} />
                        {t('actions.report')}
                      </button>
                    )
                  )}
                </div>

                {reportingId === post.id && (
                  <div className="bg-[#1b1c25] border border-black rounded-lg p-2.5 space-y-2">
                    <div className="text-[10px] font-black text-gray-300">{t('actions.reportPrompt')}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {POST_REPORT_REASONS.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setReportReason(reason)}
                          className={`text-[10px] font-black px-2 py-0.5 rounded border border-black cursor-pointer ${
                            reportReason === reason
                              ? 'bg-yellow-400 text-black'
                              : 'bg-[#2d2f3d] text-gray-300 hover:text-white'
                          }`}
                        >
                          {t(`reasons.${reason}`)}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReportingId(null)}
                        className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-[#3b3c4d] text-gray-200 cursor-pointer"
                      >
                        {t('actions.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={submittingReportId === post.id}
                        onClick={() => void handleSubmitReport(post.id)}
                        className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-rose-600 text-white cursor-pointer disabled:opacity-50"
                      >
                        {t('actions.submitReport')}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          <div className="pt-1 text-center">
            {nextCursor ? (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="px-4 py-1.5 rounded-xl border-2 border-black bg-[#3b3c4d] hover:bg-[#47485c] text-white text-xs font-black shadow-[0_3px_0_#000] active:translate-y-0.5 cursor-pointer disabled:opacity-60"
              >
                {loadingMore ? t('loadingMore') : t('loadMore')}
              </button>
            ) : (
              <span className="text-[11px] font-bold text-gray-500">{t('noMore')}</span>
            )}
          </div>
        </div>
      )}

      {admin && (
        <FeedModerationPanel
          reports={reports}
          busyPostId={moderatingId}
          onModerate={(postId, action) => void handleModerate(postId, action)}
        />
      )}
    </div>
  );
};
