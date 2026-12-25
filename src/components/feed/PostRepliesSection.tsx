import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  createPostReply,
  deletePostReply,
  fetchPostReplies,
  translateFeedError,
  type SocialReply,
} from '../../lib/feedClient';
import { REPLY_MAX_LENGTH, sanitizePostText, validateReplyInput } from '../../lib/socialPost';

export interface PostRepliesSectionProps {
  postId: string;
  canPost: boolean;
  formatTimestamp: (ms: number) => string;
  onSelectAuthor: (authorId: string) => void;
  onReplyCountDelta: (postId: string, delta: number) => void;
}

/**
 * 动态异步回复区：展开后分页加载回复，支持发表新回复与删除回复。
 */
export const PostRepliesSection: React.FC<PostRepliesSectionProps> = ({
  postId,
  canPost,
  formatTimestamp,
  onSelectAuthor,
  onReplyCountDelta,
}) => {
  const { t } = useTranslation('feed');
  const [replies, setReplies] = useState<SocialReply[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const seqRef = useRef(0);

  const loadInitial = useCallback(async () => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);
    try {
      const page = await fetchPostReplies(postId);
      if (seq !== seqRef.current) {
        return;
      }
      setReplies(page.replies);
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (seq !== seqRef.current) {
        return;
      }
      console.warn('[动态墙] 读取回复失败', postId, err);
      setError(translateFeedError(err));
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, [postId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) {
      return;
    }
    const seq = seqRef.current;
    setLoadingMore(true);
    try {
      const page = await fetchPostReplies(postId, nextCursor);
      if (seq !== seqRef.current) {
        return;
      }
      setReplies((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...page.replies.filter((r) => !seen.has(r.id))];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (seq !== seqRef.current) {
        return;
      }
      console.warn('[动态墙] 加载更多回复失败', postId, err);
      setError(translateFeedError(err));
    } finally {
      if (seq === seqRef.current) {
        setLoadingMore(false);
      }
    }
  };

  const cleanedLength = sanitizePostText(draft).length;
  const overLimit = cleanedLength > REPLY_MAX_LENGTH;
  const submitDisabled = !canPost || submitting || cleanedLength === 0 || overLimit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitDisabled) {
      return;
    }
    const checked = validateReplyInput({ text: draft });
    if (!checked.ok) {
      setSubmitError(translateFeedError(checked.code, { maxLength: REPLY_MAX_LENGTH }));
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createPostReply(postId, draft);
      setReplies((prev) => [...prev, created]);
      setDraft('');
      onReplyCountDelta(postId, 1);
    } catch (err) {
      console.warn('[动态墙] 发表回复失败', postId, err);
      setSubmitError(translateFeedError(err, { maxLength: REPLY_MAX_LENGTH }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (replyId: string) => {
    setDeletingIds((prev) => ({ ...prev, [replyId]: true }));
    setSubmitError(null);
    try {
      await deletePostReply(postId, replyId);
      setReplies((prev) => prev.filter((r) => r.id !== replyId));
      onReplyCountDelta(postId, -1);
    } catch (err) {
      console.warn('[动态墙] 删除回复失败', postId, replyId, err);
      setSubmitError(translateFeedError(err));
    } finally {
      setDeletingIds((prev) => {
        const next = { ...prev };
        delete next[replyId];
        return next;
      });
    }
  };

  return (
    <div className="bg-[#1f212d] border border-black rounded-lg p-2.5 space-y-2">
      {loading && (
        <div className="text-[11px] font-bold text-gray-400 text-center py-2">{t('replies.loading')}</div>
      )}

      {!loading && error && (
        <div className="text-[11px] font-bold text-rose-300 text-center py-1">{error}</div>
      )}

      {!loading && !error && replies.length === 0 && (
        <div className="text-[11px] font-bold text-gray-500 text-center py-1">{t('replies.empty')}</div>
      )}

      {!loading && replies.length > 0 && (
        <div className="space-y-1.5">
          {replies.map((reply) => (
            <div key={reply.id} className="bg-[#282a38] border border-black/70 rounded-lg px-2.5 py-1.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectAuthor(reply.authorId)}
                    className="text-[11px] font-black text-white hover:text-yellow-300 truncate cursor-pointer"
                  >
                    {reply.authorName}
                  </button>
                  {reply.isMine && (
                    <span className="text-[9px] font-black bg-yellow-400 text-black px-1 rounded border border-black shrink-0">
                      {t('meBadge')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold text-gray-400">{formatTimestamp(reply.createdAt)}</span>
                  {reply.canDelete && (
                    <button
                      type="button"
                      disabled={!!deletingIds[reply.id]}
                      onClick={() => void handleDelete(reply.id)}
                      aria-label={t('replies.delete')}
                      className="text-gray-400 hover:text-rose-400 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] font-bold text-gray-200 whitespace-pre-wrap break-words">{reply.text}</p>
            </div>
          ))}
          {nextCursor && (
            <div className="text-center pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="text-[10px] font-black text-yellow-300 hover:text-yellow-200 cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? t('loadingMore') : t('replies.loadMore')}
              </button>
            </div>
          )}
        </div>
      )}

      {canPost ? (
        <form onSubmit={handleSubmit} className="space-y-1.5 pt-1 border-t border-black/40">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (submitError) {
                  setSubmitError(null);
                }
              }}
              disabled={submitting}
              placeholder={t('replies.placeholder')}
              className="flex-1 min-w-0 bg-[#15161e] text-white placeholder-gray-500 text-[11px] font-bold rounded-lg border border-black px-2.5 py-1.5 focus:outline-none focus:border-yellow-400"
            />
            <button
              type="submit"
              disabled={submitDisabled}
              className="px-2.5 py-1.5 rounded-lg border border-black bg-yellow-400 hover:bg-yellow-300 disabled:bg-gray-600 disabled:text-gray-300 text-black text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Send size={11} />
              {t('replies.submit')}
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className={overLimit ? 'text-rose-400 font-mono' : 'text-gray-500 font-mono'}>
              {t('composer.charCount', { count: cleanedLength, max: REPLY_MAX_LENGTH })}
            </span>
            {submitError && <span className="text-rose-300">{submitError}</span>}
          </div>
        </form>
      ) : (
        <div className="text-[10px] font-bold text-gray-400 pt-1 border-t border-black/40">
          {t('replies.loginRequired')}
        </div>
      )}
    </div>
  );
};
