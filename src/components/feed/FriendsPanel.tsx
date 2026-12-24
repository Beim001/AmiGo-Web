import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  isDevMockFeedEnabled,
  removeFriend,
  requestFriend,
  respondFriendRequest,
  translateFeedError,
  type FriendsSnapshot,
} from '../../lib/feedClient';

export interface FriendsPanelProps {
  snapshot: FriendsSnapshot | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSelectAuthor: (uid: string) => void;
}

/**
 * 好友管理面板：展示个人玩家编号、发起好友申请、审批收到的申请以及管理已有好友。
 */
export const FriendsPanel: React.FC<FriendsPanelProps> = ({
  snapshot,
  loading,
  onRefresh,
  onSelectAuthor,
}) => {
  const { t } = useTranslation('feed');
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyUids, setBusyUids] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyUid = async () => {
    if (!snapshot?.myUid) {
      return;
    }
    if (!navigator.clipboard?.writeText) {
      setNotice(snapshot.myUid);
      return;
    }
    try {
      await navigator.clipboard.writeText(snapshot.myUid);
      setCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice(snapshot.myUid);
    }
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || submitting) {
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const looksLikeUid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed) ||
      (isDevMockFeedEnabled() && trimmed.startsWith('dev-'));
    try {
      const result = await requestFriend(looksLikeUid ? { targetUid: trimmed } : { displayName: trimmed });
      setQuery('');
      setNotice(
        result.status === 'accepted'
          ? t('friends.autoAccepted', { name: result.target.displayName })
          : t('friends.requestSent', { name: result.target.displayName }),
      );
      await onRefresh();
    } catch (err) {
      setError(translateFeedError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const setUidBusy = (uid: string, busy: boolean) => {
    setBusyUids((prev) => {
      if (busy) {
        return { ...prev, [uid]: true };
      }
      const next = { ...prev };
      delete next[uid];
      return next;
    });
  };

  const handleRespond = async (uid: string, action: 'accept' | 'reject') => {
    setUidBusy(uid, true);
    setError(null);
    setNotice(null);
    try {
      await respondFriendRequest(uid, action);
      setNotice(action === 'accept' ? t('friends.accepted') : t('friends.rejected'));
      await onRefresh();
    } catch (err) {
      setError(translateFeedError(err));
    } finally {
      setUidBusy(uid, false);
    }
  };

  const handleRemove = async (uid: string) => {
    setUidBusy(uid, true);
    setError(null);
    setNotice(null);
    try {
      await removeFriend(uid);
      setNotice(t('friends.removed'));
      await onRefresh();
    } catch (err) {
      setError(translateFeedError(err));
    } finally {
      setUidBusy(uid, false);
    }
  };

  return (
    <div id="feed-friends-panel" className="bg-[#2d2f3d] border-2 border-black rounded-xl p-3 shadow-[0_4px_0_#000] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-white font-black text-xs">
          <Users size={14} className="text-sky-400" />
          <span>{t('friends.title')}</span>
        </div>
        {snapshot?.myUid && (
          <button
            type="button"
            onClick={() => void handleCopyUid()}
            className="text-[10px] font-black text-gray-300 hover:text-yellow-300 bg-[#1b1c25] border border-black rounded px-2 py-0.5 flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
            <span>{copied ? t('friends.copied') : t('friends.copyMyId')}</span>
          </button>
        )}
      </div>

      {snapshot?.myUid && (
        <div className="text-[10px] font-mono text-gray-400 bg-[#1b1c25] border border-black rounded-lg px-2.5 py-1.5 break-all">
          {t('friends.myIdLabel')}{snapshot.myUid}
        </div>
      )}

      <form onSubmit={handleRequest} className="flex gap-1.5">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (error) {
              setError(null);
            }
          }}
          disabled={submitting}
          placeholder={t('friends.addPlaceholder')}
          className="flex-1 min-w-0 bg-[#1b1c25] text-white placeholder-gray-500 text-xs font-bold rounded-lg border-2 border-black px-2.5 py-1.5 focus:outline-none focus:border-yellow-400"
        />
        <button
          type="submit"
          disabled={submitting || query.trim().length === 0}
          className="px-3 py-1.5 rounded-lg border-2 border-black bg-sky-400 hover:bg-sky-300 disabled:bg-gray-600 disabled:text-gray-300 text-black text-xs font-black flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <UserPlus size={13} />
          {t('friends.addButton')}
        </button>
      </form>

      {error && (
        <div className="text-[11px] font-bold text-rose-300 bg-rose-950/50 border border-rose-500/50 rounded-lg px-2.5 py-1.5">
          {error}
        </div>
      )}
      {notice && (
        <div className="text-[11px] font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-500/40 rounded-lg px-2.5 py-1.5">
          {notice}
        </div>
      )}

      {loading && !snapshot && (
        <div className="text-[11px] font-bold text-gray-400 text-center py-2">{t('friends.loading')}</div>
      )}

      {snapshot && snapshot.incoming.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-amber-300">{t('friends.incomingTitle')}</div>
          {snapshot.incoming.map((item) => (
            <div key={item.uid} className="flex items-center justify-between gap-2 bg-[#1b1c25] border border-black rounded-lg px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => onSelectAuthor(item.uid)}
                className="text-xs font-black text-white hover:text-yellow-300 truncate cursor-pointer"
              >
                {item.displayName}
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={!!busyUids[item.uid]}
                  onClick={() => void handleRespond(item.uid, 'accept')}
                  className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-emerald-600 text-white cursor-pointer disabled:opacity-50"
                >
                  {t('friends.accept')}
                </button>
                <button
                  type="button"
                  disabled={!!busyUids[item.uid]}
                  onClick={() => void handleRespond(item.uid, 'reject')}
                  className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-[#3b3c4d] text-gray-200 cursor-pointer disabled:opacity-50"
                >
                  {t('friends.reject')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {snapshot && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-gray-300">
            {t('friends.listTitle', { count: snapshot.friends.length })}
          </div>
          {snapshot.friends.length === 0 ? (
            <div className="text-[11px] font-bold text-gray-500">{t('friends.empty')}</div>
          ) : (
            snapshot.friends.map((item) => (
              <div key={item.uid} className="flex items-center justify-between gap-2 bg-[#1b1c25] border border-black rounded-lg px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => onSelectAuthor(item.uid)}
                  className="text-xs font-black text-white hover:text-yellow-300 truncate cursor-pointer"
                >
                  {item.displayName}
                </button>
                <button
                  type="button"
                  disabled={!!busyUids[item.uid]}
                  onClick={() => void handleRemove(item.uid)}
                  className="text-[10px] font-black text-gray-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <UserMinus size={11} />
                  {t('friends.remove')}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {snapshot && snapshot.outgoing.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-gray-400">{t('friends.outgoingTitle')}</div>
          {snapshot.outgoing.map((item) => (
            <div key={item.uid} className="flex items-center justify-between gap-2 bg-[#1b1c25] border border-black rounded-lg px-2.5 py-1.5">
              <span className="text-xs font-bold text-gray-300 truncate">{item.displayName}</span>
              <button
                type="button"
                disabled={!!busyUids[item.uid]}
                onClick={() => void handleRemove(item.uid)}
                className="text-[10px] font-black text-gray-400 hover:text-rose-300 flex items-center gap-0.5 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <X size={11} />
                {t('friends.cancelRequest')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
