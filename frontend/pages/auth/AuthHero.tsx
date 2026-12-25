import { PosterRow } from '../../components/PosterRow';

const posters = ['Drama', 'Comédia', 'Suspense', 'Aventura', 'Animação', 'Romance', 'Terror', 'Ficção científica', 'Musical', 'Documentário', 'Faroeste'].map((title, id) => ({
  id, title, posterUrl: null,
}));

export default function AuthHero() {
  return (
    <div className="auth-hero">
      <PosterRow items={posters} />
    </div>
  );
}
