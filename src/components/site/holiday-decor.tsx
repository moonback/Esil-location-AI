import styles from "./holiday-decor.module.css";

const flakes = Array.from({ length: 26 }, (_, index) => ({
  left: `${(index * 37) % 100}%`,
  delay: `${(index % 9) * -1.6}s`,
  duration: `${13 + (index % 7) * 2}s`,
  size: `${4 + (index % 4) * 2}px`,
}));

export function HolidayDecor({ newYear }: { newYear: number }) {
  return (
    <>
      <div className={styles.lights} aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => <span key={index} />)}
      </div>
      <aside className={styles.banner} aria-label="Édition fêtes de fin d’année">
        <span className={styles.bannerLine} />
        <span className={styles.bannerText}>
          <span className={styles.sparkle} aria-hidden="true">✦</span>
          Joyeuses fêtes <span className={styles.separator}>·</span> Belle année {newYear}
          <span className={styles.bannerSub}> — Préparons ensemble vos événements</span>
          <span className={styles.sparkle} aria-hidden="true">✦</span>
        </span>
        <span className={styles.bannerLine} />
      </aside>
      <div className={styles.snow} aria-hidden="true">
        {flakes.map((flake, index) => (
          <span
            key={index}
            className={styles.flake}
            style={{
              left: flake.left,
              animationDelay: flake.delay,
              animationDuration: flake.duration,
              width: flake.size,
              height: flake.size,
            }}
          />
        ))}
      </div>
    </>
  );
}
