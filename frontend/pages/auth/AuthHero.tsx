import { PosterHall } from '../../components/PosterHall';

const posters = ['Drama', 'Comédia', 'Suspense', 'Aventura', 'Animação', 'Romance'].map((title, id) => ({
  id, title, posterUrl: null, note: 'Cine.Pass',
}));

export default function AuthHero() {
  return (
    <div className="auth-hero">
      <PosterHall items={posters} />
      <p className="auth-brand">Cine.Pass</p>
    </div>
  );
}
