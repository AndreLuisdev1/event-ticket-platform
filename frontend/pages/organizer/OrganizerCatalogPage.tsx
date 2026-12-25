import { toDateTimeInput } from './eventDate';
import { maskPrice, priceFromMask } from './price';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import InputAdornment from '@mui/material/InputAdornment';
import Pagination from '@mui/material/Pagination';
import PaginationItem from '@mui/material/PaginationItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { useAuth } from '../../contexts/AuthContext';
import { growFrom } from '../../components/motion';
import { DrawnCheck } from '../../components/DrawnCheck';
import { LoadingPosters, LoadingRow } from '../../components/Loading';
import { HallTitle, Poster, PosterRow } from '../../components/PosterRow';
import { apiFetch } from '../../src/api';
import './organizerCatalog.css';


type Movie = {
  tmdb_id: number;
  title: string;
  overview: string | null;
  release_date: string | null;
  vote_average: number | null;
  poster_url: string | null;
};

type NowPlayingResponse = { results: Movie[]; page: number; total_pages: number };

const pageArrows = {
  previous: () => <span><ArrowBackIcon /><b>Anterior</b></span>,
  next: () => <span><b>Próxima</b><ArrowForwardIcon /></span>,
};

export default function OrganizerCatalogPage() {
  const { user } = useAuth();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [eventForm, setEventForm] = useState({ date: '', location: '', price: '', capacity: '' });
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [eventError, setEventError] = useState('');
  const [eventSuccess, setEventSuccess] = useState('');

  const dialogOrigin = useRef<Element | null>(null);

  useEffect(() => { void loadNowPlaying(1); }, []);

  async function request<T>(path: string): Promise<T> {
    const response = await apiFetch(path);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.detail ?? 'Não foi possível carregar o catálogo.');
    }
    return await response.json() as T;
  }

  async function loadNowPlaying(nextPage: number) {
    setIsLoading(true); setError(''); setIsSearching(false);
    try {
      const data = await request<NowPlayingResponse>(`/tmdb/now-playing?page=${nextPage}`);
      setMovies(data.results); setPage(data.page); setTotalPages(Math.min(data.total_pages, 500));
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Não foi possível carregar o catálogo.'); }
    finally { setIsLoading(false); }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const searchQuery = query.trim();
    if (!searchQuery) { await loadNowPlaying(1); return; }
    setIsLoading(true); setError(''); setIsSearching(true);
    try {
      setMovies(await request<Movie[]>(`/tmdb/search?query=${encodeURIComponent(searchQuery)}`));
      setTotalPages(1);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Não foi possível buscar filmes.'); }
    finally { setIsLoading(false); }
  }

  function getMinDateTime(): string {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return toDateTimeInput(now);
  }

  function openEventDialog(movie: Movie, origin: Element | null) {
    dialogOrigin.current = origin;
    setSelectedMovie(movie);
    setEventForm({ date: '', location: '', price: '', capacity: '' });
    setEventError('');
    setEventSuccess('');
  }

  function closeEventDialog() {
    if (!isCreatingEvent) setSelectedMovie(null);
  }

  function updateEventField(field: keyof typeof eventForm, value: string) {
    setEventForm((current) => ({ ...current, [field]: value }));
  }

  async function handleCreateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMovie) return;
    setIsCreatingEvent(true);
    setEventError('');
    setEventSuccess('');
    try {
      const response = await apiFetch(`/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedMovie.title,
          description: selectedMovie.overview,
          date: new Date(eventForm.date).toISOString(),
          location: eventForm.location,
          price: priceFromMask(eventForm.price),
          capacity: Number(eventForm.capacity),
          tmdb_id: selectedMovie.tmdb_id,
          poster_url: selectedMovie.poster_url,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? 'Não foi possível criar o evento.');
      }
      setEventSuccess('Evento criado com sucesso.');
      setEventForm({ date: '', location: '', price: '', capacity: '' });
    } catch (requestError) {
      setEventError(requestError instanceof Error ? requestError.message : 'Não foi possível criar o evento.');
    } finally {
      setIsCreatingEvent(false);
    }
  }

  if (user?.role !== 'ORGANIZER') return <Navigate to="/" replace />;

  return (
    <section className="organizer-catalog">
      {isLoading && !isSearching && movies.length === 0 && <LoadingRow />}
      {!isSearching && movies.length > 0 && (
        <PosterRow covered={selectedMovie !== null} items={movies.map((movie) => ({ id: movie.tmdb_id, title: movie.title, posterUrl: movie.poster_url }))}
                    onSelect={(id, origin) => { const movie = movies.find((item) => item.tmdb_id === id); if (movie) openEventDialog(movie, origin); }}>
          {(id, open) => {
            const movie = movies.find((item) => item.tmdb_id === id)!;
            return (
              <>
                <HallTitle key={movie.tmdb_id} title={movie.title} />
                <div className="row-details">
                  {movie.vote_average ? (
                    <strong><StarIcon /><span aria-label={`Nota ${movie.vote_average.toFixed(1)} de 10`} role="img">{movie.vote_average.toFixed(1)}<small>/10</small></span></strong>
                  ) : <span><StarIcon />Sem nota</span>}
                  <span><CalendarMonthIcon />{movie.release_date?.slice(0, 4) ?? 'Estreia'}</span>
                </div>
                <Button variant="contained" startIcon={<AddIcon />} onClick={open}>Criar Evento</Button>
              </>
            );
          }}
        </PosterRow>
      )}

      <div className="catalog-subhead">
        <div>
          <h2 className="catalog-grid-title">{isSearching ? 'Resultados da Busca' : 'Catálogo em Cartaz'}</h2>
          <span className="catalog-count">{isLoading ? 'Carregando títulos…' : `${movies.length} títulos disponíveis`}</span>
        </div>

        <form className="catalog-search-form" onSubmit={handleSearch}>
          <TextField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar filme..." size="small" className="search-reveal"
                     slotProps={{ htmlInput: { 'aria-label': 'Buscar filme' }, input: {
                       startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment>,
                       endAdornment: <InputAdornment position="end"><IconButton type="submit" aria-label="Buscar" edge="end"><ArrowForwardIcon /></IconButton></InputAdornment>,
                     } }} />
        </form>
      </div>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {isLoading ? (
        <LoadingPosters kind="movie" count={20} />
      ) : (
        <>
          <div className="movie-grid">
            {movies.map((movie) => (
              <Card className="movie-card" key={movie.tmdb_id}>
                <div className="movie-poster-wrap">
                  <Poster title={movie.title} url={movie.poster_url} />
                  <span className="movie-rating-badge">
                    <StarIcon className="movie-card-star" />
                    {movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}
                  </span>
                </div>

                <CardContent className="movie-card-body">
                  <span className="movie-year-tag"><CalendarMonthIcon />{movie.release_date?.slice(0, 4) ?? 'Ano não inf.'}</span>
                  <Typography className="movie-title" title={movie.title}>{movie.title}</Typography>
                  <Typography className="movie-overview">{movie.overview || 'Sinopse não informada pelo TMDB.'}</Typography>
                    <Button className="movie-action-btn" startIcon={<AddIcon />} variant="outlined" onClick={(click) => openEventDialog(movie, click.currentTarget.closest('.movie-card')!.querySelector('.movie-poster-wrap'))}>
                    Criar evento
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {!isSearching && totalPages > 1 && (
            <Pagination className="catalog-pagination" count={totalPages} page={page} onChange={(_, value) => void loadNowPlaying(value)}
                        aria-label="Páginas do catálogo"
                        getItemAriaLabel={(type, target, selected) => type === 'page' ? `${selected ? 'Página' : 'Ir para a página'} ${target}` : type === 'next' ? 'Próxima página' : 'Página anterior'}
                        renderItem={(item) => <PaginationItem {...item} slots={pageArrows} />} />
          )}
        </>
      )}

      {/* ── DIALOG PERSONALIZADO DE CRIAR EVENTO ── */}
      <Dialog open={selectedMovie !== null} onClose={closeEventDialog} fullWidth maxWidth="sm" slotProps={{ paper: { className: 'event-dialog-paper' }, transition: growFrom(dialogOrigin) }}>
        {selectedMovie && (
          <form onSubmit={handleCreateEvent}>
            <DialogTitle className="event-dialog-title">
              <div>
                <h2>Configurar Sessão</h2>
              </div>
              <IconButton aria-label="Fechar" className="event-dialog-close" onClick={closeEventDialog} disabled={isCreatingEvent}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>

            <DialogContent className="event-dialog-content">
              {/* Miniatura do filme selecionado */}
              <div className="dialog-movie-preview">
                <div className="dialog-movie-thumb"><Poster title={selectedMovie.title} url={selectedMovie.poster_url} /></div>
                <div className="dialog-movie-details">
                  <Typography className="dialog-movie-name">{selectedMovie.title}</Typography>
                  <div className="dialog-movie-meta">
                    <span className="dialog-movie-year"><CalendarMonthIcon />{selectedMovie.release_date?.slice(0, 4) ?? 'N/A'}</span>
                    <span className="dialog-movie-rating"><StarIcon />{selectedMovie.vote_average ? selectedMovie.vote_average.toFixed(1) : 'N/A'}</span>
                  </div>
                  <p className="dialog-movie-synopsis">{selectedMovie.overview || 'Sinopse não informada pelo TMDB.'}</p>
                </div>
              </div>

              {/* Campos do formulário */}
              <Stack className="event-dialog-fields" spacing={2.5}>
                <div className="field-row">
                  <TextField label="Data e hora da sessão" type="datetime-local" value={eventForm.date} onChange={(e) => updateEventField('date', e.target.value)} required slotProps={{ htmlInput: { min: getMinDateTime() }, input: { startAdornment: <InputAdornment position="start"><CalendarMonthIcon /></InputAdornment> } }} />
                
                  <TextField label="Local do evento" value={eventForm.location} onChange={(e) => updateEventField('location', e.target.value)} 
                             placeholder="Ex.: Cine Roxy - Sala IMAX" 
                             required slotProps={{ input: { startAdornment: <InputAdornment position="start"><LocationOnIcon /></InputAdornment> } }} />
                </div>

                <div className="field-row">
                  <TextField label="Preço do ingresso" value={eventForm.price} onChange={(e) => 
                             updateEventField('price', maskPrice(e.target.value))} placeholder="R$ 0,00" required slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'off' }, input: { startAdornment: <InputAdornment position="start"><ConfirmationNumberIcon /></InputAdornment> } }} />
                  <TextField label="Capacidade (máx. 100)" type="number" value={eventForm.capacity} onChange={(e) => 
                             updateEventField('capacity', e.target.value)} placeholder="1 a 100" 
                             required slotProps={{ htmlInput: { min: 1, max: 100, step: 1 }, 
                             input: { startAdornment: <InputAdornment position="start"><PeopleAltIcon /></InputAdornment> } }} />
                </div>
              </Stack>

              {eventError && <Alert className="event-dialog-alert" severity="error">{eventError}</Alert>}
              {eventSuccess && <Alert className="event-dialog-alert" severity="success" icon={<DrawnCheck />}>{eventSuccess}</Alert>}
            </DialogContent>

            <DialogActions className="event-dialog-actions">
              <Button onClick={closeEventDialog} disabled={isCreatingEvent} className="dialog-btn-cancel">
                Cancelar
              </Button>
              <Button type="submit" variant="contained" disabled={isCreatingEvent} startIcon={<AddIcon />} className="dialog-btn-submit">
                {isCreatingEvent ? 'Criando Sessão...' : 'Criar Evento'}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </section>
  );
}
