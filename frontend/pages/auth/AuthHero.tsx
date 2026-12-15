import useMediaQuery from '@mui/material/useMediaQuery';

export default function AuthHero() {
  const motionAllowed = useMediaQuery('(prefers-reduced-motion: no-preference)');

  return (
    <div className="auth-hero">
      {motionAllowed && (
        <video
          src={import.meta.env.BASE_URL + 'motion/cinema.mp4'}
          poster={import.meta.env.BASE_URL + 'motion/cinema.webp'}
          autoPlay
          muted
          playsInline
          aria-hidden="true"
        />
      )}
      <p className="auth-brand">cine<span>.</span>pass</p>
    </div>
  );
}
