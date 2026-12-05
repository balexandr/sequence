import Tutorial from './Tutorial';
import styles from './HowToPlay.module.css';

function Row({ n, label, className = '', style }) {
  return (
    <div className={`${styles.row} ${className}`} style={style}>
      {n !== '' && <span className={styles.num}>{n}</span>}
      <span>{label}</span>
    </div>
  );
}

// Internet starts on top, gets dragged to the bottom; the others shift up.
function DragOrder() {
  return (
    <div className={styles.list}>
      <span className={styles.prompt}>Oldest first</span>
      <div className={styles.rows}>
        <Row n="" label="Internet" className={styles.dragged} />
        <Row n="" label="Printing press" className={styles.shiftUp} />
        <Row n="" label="Telephone" className={styles.shiftUp} />
      </div>
    </div>
  );
}

// Submit: rows reveal right, right, wrong.
function Check() {
  const order = ['Telephone', 'Printing press', 'Internet'];
  const ok = [false, false, true];
  return (
    <div className={styles.list}>
      <span className={styles.prompt}>Oldest first</span>
      <div className={styles.rows}>
        {order.map((label, i) => (
          <Row key={label} n={i + 1} label={label} className={ok[i] ? styles.right : styles.wrong} style={{ '--d': `${0.4 + i * 0.35}s` }} />
        ))}
      </div>
    </div>
  );
}

// Share-grid style: first try has misses, second try is all green.
function Tries() {
  const tries = ['gwgwgg', 'gggggg'];
  return (
    <div className={styles.tries}>
      {tries.map((t, r) => (
        <div key={r} className={styles.tryRow}>
          {t.split('').map((s, c) => (
            <span key={c} className={`${styles.sq} ${s === 'g' ? styles.sqG : styles.sqR}`} style={{ '--d': `${r * 1.1 + c * 0.08}s` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function HowToPlay({ onClose }) {
  const cards = [
    { demo: <DragOrder />, title: 'Drag into order', text: "Put all 6 in order for today's prompt." },
    { demo: <Check />, title: 'Submit to check', text: "Green is in the right spot. Red isn't." },
    { demo: <Tries />, title: 'Three tries', text: 'Fix the red ones. Fewer tries, better score.' },
  ];
  return <Tutorial cards={cards} onClose={onClose} />;
}
