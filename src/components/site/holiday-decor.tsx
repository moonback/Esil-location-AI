import styles from "./holiday-decor.module.css";

const flakes = Array.from({ length: 20 }, (_, index) => ({
  left: `${(index * 47 + 9) % 100}%`,
  delay: `${(index % 10) * -1.7}s`,
  duration: `${15 + (index % 6) * 2}s`,
  size: `${5 + (index % 3) * 2}px`,
  drift: `${(index % 2 === 0 ? 1 : -1) * (12 + (index % 5) * 5)}px`,
}));

export function HolidayDecor({ newYear }: { newYear: number }) {
  return (
    <>
      <div className={styles.lights} aria-hidden="true">
        {Array.from({ length: 22 }, (_, index) => <span key={index} />)}
      </div>
      <aside className={styles.banner} aria-label="Édition fêtes de fin d’année">
        <span className={styles.ornament} aria-hidden="true">✦</span>
        <span className={styles.bannerContent}>
          <span className={styles.eyebrow}>L’esprit des fêtes s’invite chez ESIL</span>
          <span className={styles.headline}>
            Joyeuses fêtes <span className={styles.separator}>·</span> Belle année {newYear}
          </span>
          <span className={styles.bannerSub}>Tout pour faire de vos événements de beaux souvenirs.</span>
        </span>
        <span className={styles.ornament} aria-hidden="true">✧</span>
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
              "--flake-drift": flake.drift,
            } as React.CSSProperties}
          />
        ))}
      </div>
    </>
  );
}
