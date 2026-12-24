import React, { useEffect, useRef, useState } from 'react';
import { Globe, Send, ShieldCheck, Sparkles, Users, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  POST_MAX_LENGTH,
  sanitizePostText,
  validatePostInput,
  type CreatePostInput,
  type PostVisibility,
  type ShareEventDraft,
} from '../../lib/socialPost';
import { translateFeedError } from '../../lib/feedClient';

export interface PendingShareDraft {
  token: number;
  draft: ShareEventDraft;
}

export interface PostComposerProps {
  /** 当前账号是否允许发布动态（已登录且已验证邮箱） */
  canPost: boolean;
  /** 从人生日志点击「分享」带入的可编辑草稿 */
  pendingShare?: PendingShareDraft | null;
  /** 发布提交回调 */
  onPublish: (input: CreatePostInput) => Promise<void>;
  /** 清除外部传入的待分享草稿 */
  onClearPendingShare?: () => void;
}

const formatGameDate = (year: number, month: number) => `${year}.${month < 10 ? `0${month}` : month}`;

/**
 * 动态发布表单：支持公开与仅好友可见切换、人生日志事件预填审阅、字数上限与隐私说明。
 */
export const PostComposer: React.FC<PostComposerProps> = ({
  canPost,
  pendingShare,
  onPublish,
  onClearPendingShare,
}) => {
  const { t } = useTranslation('feed');
  const { t: tLog } = useTranslation('log');
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [attachedEvent, setAttachedEvent] = useState<Omit<ShareEventDraft, 'text'> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postedNotice, setPostedNotice] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!pendingShare) {
      return;
    }
    const { draft } = pendingShare;
    setText(draft.text);
    setAttachedEvent({
      gameYear: draft.gameYear,
      gameMonth: draft.gameMonth,
      eventCategory: draft.eventCategory,
      eventSummary: draft.eventSummary,
    });
    setError(null);
    setPostedNotice(false);
    onClearPendingShare?.();
    textareaRef.current?.focus();
  }, [pendingShare, onClearPendingShare]);

  const cleanedLength = sanitizePostText(text).length;
  const overLimit = cleanedLength > POST_MAX_LENGTH;
  const submitDisabled = !canPost || submitting || cleanedLength === 0 || overLimit;

  const handleClearEvent = () => {
    setAttachedEvent(null);
    onClearPendingShare?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitDisabled) {
      return;
    }
    const payload: CreatePostInput = {
      text,
      visibility,
      ...(attachedEvent
        ? {
            gameYear: attachedEvent.gameYear,
            gameMonth: attachedEvent.gameMonth,
            eventCategory: attachedEvent.eventCategory,
            eventSummary: attachedEvent.eventSummary,
          }
        : {}),
    };
    const checked = validatePostInput(payload);
    if (!checked.ok) {
      setError(translateFeedError(checked.code));
      return;
    }
    setSubmitting(true);
    setError(null);
    setPostedNotice(false);
    try {
      await onPublish(payload);
      setText('');
      setAttachedEvent(null);
      onClearPendingShare?.();
      setPostedNotice(true);
    } catch (err) {
      setError(translateFeedError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#2d2f3d] border-2 border-black rounded-xl p-3 shadow-[0_4px_0_#000] space-y-2.5"
    >
      {attachedEvent && (
        <div className="bg-[#1f2230] border-2 border-yellow-400/70 rounded-lg p-2.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles size={13} className="text-yellow-400 shrink-0" />
              <span className="text-[11px] font-black text-yellow-300 truncate">
                {t('composer.sharedEventTitle')}
              </span>
              <span className="text-[10px] font-bold text-gray-300 bg-black/50 px-1.5 py-0.5 rounded border border-black shrink-0">
                {formatGameDate(attachedEvent.gameYear, attachedEvent.gameMonth)}
              </span>
              <span className="text-[10px] font-black text-white bg-[#4c3266] px-1.5 py-0.5 rounded border border-black shrink-0">
                {tLog(`categories.${attachedEvent.eventCategory}`)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClearEvent}
              aria-label={t('composer.removeEvent')}
              className="text-gray-400 hover:text-white cursor-pointer p-0.5 shrink-0"
            >
              <X size={14} />
            </button>
          </div>
          <p className="text-xs font-bold text-gray-200 break-words">{attachedEvent.eventSummary}</p>
        </div>
      )}

      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) {
            setError(null);
          }
          if (postedNotice) {
            setPostedNotice(false);
          }
        }}
        rows={3}
        disabled={!canPost || submitting}
        placeholder={canPost ? t('composer.placeholder') : t('composer.loginRequired')}
        className="w-full resize-none bg-[#1b1c25] text-white placeholder-gray-500 text-xs font-bold rounded-lg border-2 border-black px-3 py-2 focus:outline-none focus:border-yellow-400 disabled:opacity-60"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="inline-flex bg-[#1b1c25] p-0.5 rounded-lg border border-black gap-0.5">
            <button
              type="button"
              disabled={!canPost || submitting}
              onClick={() => setVisibility('public')}
              className={`px-2 py-0.5 rounded text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                visibility === 'public' ? 'bg-yellow-400 text-black' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Globe size={11} />
              {t('visibility.public')}
            </button>
            <button
              type="button"
              disabled={!canPost || submitting}
              onClick={() => setVisibility('friends')}
              className={`px-2 py-0.5 rounded text-[10px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                visibility === 'friends' ? 'bg-sky-400 text-black' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Users size={11} />
              {t('visibility.friends')}
            </button>
          </div>
          <span
            className={`text-[11px] font-black font-mono ${overLimit ? 'text-rose-400' : 'text-gray-400'}`}
          >
            {t('composer.charCount', { count: cleanedLength, max: POST_MAX_LENGTH })}
          </span>
        </div>

        <button
          type="submit"
          disabled={submitDisabled}
          className="px-3.5 py-1.5 rounded-lg border-2 border-black bg-yellow-400 hover:bg-yellow-300 disabled:bg-gray-600 disabled:text-gray-300 text-black font-black text-xs flex items-center gap-1.5 shadow-[0_2px_0_#000] active:translate-y-0.5 disabled:active:translate-y-0 cursor-pointer disabled:cursor-not-allowed transition-all"
        >
          <Send size={13} />
          {submitting ? t('composer.submitting') : t('composer.submit')}
        </button>
      </div>

      {!canPost && (
        <div className="text-[11px] font-bold text-amber-300 bg-[#1b1c25] border border-amber-500/40 rounded-lg px-2.5 py-1.5">
          {t('composer.loginRequired')}
        </div>
      )}

      {error && (
        <div role="alert" className="text-[11px] font-bold text-rose-300 bg-rose-950/50 border border-rose-500/50 rounded-lg px-2.5 py-1.5">
          {error}
        </div>
      )}

      {postedNotice && (
        <div className="text-[11px] font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-500/40 rounded-lg px-2.5 py-1.5">
          {t('composer.posted')}
        </div>
      )}

      <div className="flex items-start gap-1.5 text-[10px] text-gray-400 font-bold leading-relaxed pt-0.5">
        <ShieldCheck size={13} className="text-gray-400 shrink-0 mt-0.5" />
        <span>
          {visibility === 'friends' ? t('composer.friendsPrivacyNotice') : t('composer.privacyNotice')}
        </span>
      </div>
    </form>
  );
};
