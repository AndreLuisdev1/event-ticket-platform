import { PosterRow } from '../../components/PosterRow';

// Vitrine fixa: o catálogo exige login, então o servidor não pode informar aqui o que está em cartaz.
// A ordem alterna as cores; o primeiro é o que aparece levantado.
const posters = [
  ['La La Land', 'AvMietG6xuobpSSdmVnKuTjv4bL'],
  ['Metrópolis', 'xBx21HvGJCb15PKWkyb7uc435Wx'],
  ['Central do Brasil', 'qfyWFhUhqeNRU9HmCaBDAxVKRZ9'],
  ['Moonlight', 'AekOkoT88EhDHikUQXQcKri2q4B'],
  ['Ela', 'yyDGhBY8RYXyXYADeFq1BDxpLkl'],
  ['2001: Uma Odisseia no Espaço', 'pVCmLuATJ0lQs4Vx1zUJUN0if2A'],
  ['Cidade de Deus', 'gfnXixcGC060QcG6JPxN6AMdVsq'],
  ['Interestelar', 'tR1XVa5bxgdh2bRw2u0DzrgkO2l'],
  ['Blade Runner 2049', '49pANIZXRAdHUiWjjBv4vxPeqRC'],
  ['O Agente Secreto', 't1DQ4XXIqTm5LvUjz8jypN43JjZ'],
  ['A Viagem de Chihiro', 'hhoKhsyJ3hFaxEm5pMdZRiTu2lJ'],
  ['Duna: Parte Dois', '8LJJjLjAzAwXS40S5mx79PJ2jSs'],
  ['Homem-Aranha: No Aranhaverso', 'ybQSBSrINtjWsJQ6Ih8sva8HlEZ'],
  ['Cisne Negro', 'tqlmLBt2i5SHNpXEj2nqk10Crwa'],
  ['O Grande Hotel Budapeste', 'yabOguSrb8ffUXCkI6t8Rw7xtSh'],
].map(([title, file], id) => ({ id, title, posterUrl: `https://image.tmdb.org/t/p/w500/${file}.jpg` }));

export default function AuthHero() {
  return (
    <div className="auth-hero">
      <PosterRow items={posters} />
      <p className="auth-credit">Cartazes: TMDB</p>
    </div>
  );
}
