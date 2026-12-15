import { useState, useEffect } from 'react';
import { useGameState } from './hooks/useGameState';
import { useStats } from './hooks/useStats';
import PromptBox from './components/PromptBox';
import GameBoard from './components/GameBoard';
import ScoreBar from './components/ScoreBar';
import WinScreen from './components/WinScreen';
import HowToPlay from './components/HowToPlay';
import StatsScreen from './components/StatsScreen';
import LeaderboardPanel from './components/LeaderboardPanel';
import styles from './App.module.css';
import { GameLogo } from './components/GameLogo';
import { NoodleLogoIcon } from './components/NoodleLogo';
import { recordTodayShare, getCompletedTodayCount, buildShareAllText, copyToClipboard, TOTAL_GAMES } from './utils/shareAll';
import { toLeaderboardScore } from './utils/leaderboardScore';
import { fetchTodayBoard, findMyRow, wouldQualify } from './utils/leaderboard';
import { IconCheckmark, IconShare, IconClipboard, IconLeaderboard } from './components/Icons';
import { recordHistory } from './lib/history';
import { shouldRecordResult } from './utils/game';
import Presence from './components/Presence';
import { haptic } from './utils/haptics';
import BugReport from './components/BugReport';
import { withLink } from './utils/shareLink';
import { useShareAllCard } from './utils/useShareAllCard';

// Win sheet waits so the board's solve celebration plays first.
const WIN_SHEET_DELAY = 900;

const HOW_TO_PLAY_KEY = 'sequence-how-to-play-seen';

export default function App() {
  const {
    puzzle,
    items,
    attempts,
    attemptNumber,
    maxAttempts,
    gameStatus,
    feedback,
    showFeedback,
    initialized,
    dateKey,
    puzzleNumber,
    elapsedSecondsAtWin,
    lastGuessOrder,
    reorderItems,
    submitGuess,
    generateShareText,
  } = useGameState();

  const { stats, history, winPct, recordGame } = useStats();

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);
  const [shareAllCount, setShareAllCount] = useState(0);
  const [shareAllCopied, setShareAllCopied] = useState(false);
  const currentYear = new Date().getFullYear();

  const shareAllCard = useShareAllCard(dateKey, shareAllCount);
  const handleShareAll = async () => {
    if (await shareAllCard.share()) return;
    const text = buildShareAllText(dateKey);
    if (!text) return;
    if (navigator.share) {
      try { await navigator.share({ text: withLink(text) }); return; } catch {}
    }
    await copyToClipboard(text);
    setShareAllCopied(true);
    setTimeout(() => setShareAllCopied(false), 2500);
  };

  const footer = (
    <footer className={styles.footer}>
      <a href="https://noodlegames.co" target="_blank" rel="noopener noreferrer" className={styles.footerLogo}>
        <NoodleLogoIcon size={18} /> NoodleGames
      </a>
      {shareAllCount > 0 && (
        <button
          className={`${styles.footerShareAll} ${shareAllCopied ? styles.copied : ''}`}
          onClick={handleShareAll}
        >
          {shareAllCopied
            ? <><IconCheckmark size={13} /> Copied</>
            : <><IconShare size={13} /> Share all completed ({shareAllCount}/{TOTAL_GAMES})</>}
        </button>
      )}
      <BugReport game="Sequence" />
      <a href="https://noodlegames.co/privacy" target="_blank" rel="noopener noreferrer" className={styles.footerPrivacy}>Privacy Policy</a>
      <span className={styles.footerCopy}>© {currentYear} NoodleGames.co</span>
    </footer>
  );

  useEffect(() => {
    try {
      if (!localStorage.getItem(HOW_TO_PLAY_KEY)) {
        setShowHowToPlay(true);
      }
    } catch {}
  }, []);

  const dismissHowToPlay = () => {
    setShowHowToPlay(false);
    try { localStorage.setItem(HOW_TO_PLAY_KEY, '1'); } catch {}
  };

  // End-of-game side effects. Skipped when a reload restores a game whose
  // result is already in history, so they fire once per day.
  useEffect(() => {
    if (!shouldRecordResult(gameStatus, history, dateKey)) return;
    const won = gameStatus === 'won';
    const pending = won ? toLeaderboardScore(attemptNumber, elapsedSecondsAtWin) : null;
    recordGame(dateKey, won, attemptNumber, attempts);
    recordTodayShare('sequence', dateKey, generateShareText());
    recordHistory('sequence', gameStatus, won ? pending.scoreDisplay : 'Out of guesses');
    haptic(won ? 'success' : 'error');
    if (!won) return;

    // Auto-opens the leaderboard (initials prompt included) a beat after
    // a qualifying win, instead of making the player click "today's
    // leaderboard" to find out they made the cut.
    const t = setTimeout(() => {
      fetchTodayBoard('sequence', dateKey).then((board) => {
        if (!board.config) return;
        if (findMyRow('sequence', board.rows)) return;
        if (wouldQualify(pending.score, board.rows, board.config)) {
          setShowLeaderboard(true);
        }
      });
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameStatus]);

  // A new day (midnight rollover with the tab open) gets its own win screen.
  useEffect(() => {
    setWinDismissed(false);
  }, [dateKey]);

  useEffect(() => {
    setShareAllCount(getCompletedTodayCount(dateKey));
  }, [gameStatus, dateKey]);

  if (!initialized) return null;

  if (!puzzle) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <h1 className={styles.logo}><GameLogo />Sequence</h1>
          </div>
        </header>
        <div className={styles.noPuzzle}>
          <span className={styles.noPuzzleEmoji}><IconClipboard size={48} /></span>
          <p>No puzzle for today yet.</p>
          <p className={styles.muted}>Check back tomorrow!</p>
        </div>
        {footer}
      </div>
    );
  }

  const isGameOver = gameStatus === 'won' || gameStatus === 'lost';

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.logo}><GameLogo />Sequence</h1>
          {puzzleNumber && <span className={styles.puzzleNumber}>#{puzzleNumber}</span>}
        </div>
        <div className={styles.headerRight}>
          <button
            className={styles.iconButton}
            onClick={() => setShowLeaderboard(true)}
            aria-label="Leaderboard"
          >
            <IconLeaderboard size={20} />
          </button>
          <button
            className={styles.iconButton}
            onClick={() => setShowStats(true)}
            aria-label="Statistics"
          >
            <svg
              className={styles.statsIcon}
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M4 20H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="6" y="11" width="2.8" height="7" rx="1" fill="currentColor" />
              <rect x="10.6" y="7" width="2.8" height="11" rx="1" fill="currentColor" opacity="0.9" />
              <rect x="15.2" y="4" width="2.8" height="14" rx="1" fill="currentColor" opacity="0.8" />
            </svg>
          </button>
          <button
            className={styles.iconButton}
            onClick={() => setShowHowToPlay(true)}
            aria-label="How to play"
          >
            ?
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <PromptBox prompt={puzzle.prompt} hint={puzzle.hint} />

        <ScoreBar
          feedback={showFeedback ? feedback : null}
          attemptNumber={attemptNumber}
          maxAttempts={maxAttempts}
        />

        <GameBoard
          items={items}
          feedback={feedback}
          showFeedback={showFeedback}
          disabled={isGameOver}
          onReorder={reorderItems}
        />

        {!isGameOver && (
          <button
            className={styles.submitButton}
            onClick={submitGuess}
            disabled={showFeedback}
          >
            {showFeedback
              ? 'Drag to rearrange'
              : attemptNumber === 0
                ? 'Lock it in'
                : `Try again (${maxAttempts - attemptNumber} left)`}
          </button>
        )}
      </main>

      <Presence show={isGameOver && !winDismissed} delay={WIN_SHEET_DELAY}>{() => (
        <WinScreen
          gameStatus={gameStatus}
          attempts={attempts}
          answer={puzzle.answer}
          lastGuess={lastGuessOrder}
          generateShareText={generateShareText}
          stats={stats}
          winPct={winPct}
          onDismiss={() => setWinDismissed(true)}
          onViewLeaderboard={() => setShowLeaderboard(true)}
        />
      )}</Presence>

      <Presence show={showHowToPlay}>{() => (
        <HowToPlay onClose={dismissHowToPlay} />
      )}</Presence>

      <Presence show={showLeaderboard}>{() => (
        <LeaderboardPanel
          dateKey={dateKey}
          pendingScore={gameStatus === 'won' ? toLeaderboardScore(attemptNumber, elapsedSecondsAtWin) : null}
          onClose={() => setShowLeaderboard(false)}
        />
      )}</Presence>

      <Presence show={showStats}>{() => (
        <StatsScreen
          stats={stats}
          winPct={winPct}
          history={history}
          maxAttempts={maxAttempts}
          onClose={() => setShowStats(false)}
        />
      )}</Presence>

      {footer}
    </div>
  );
}
