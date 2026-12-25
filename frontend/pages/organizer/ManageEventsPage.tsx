import { toDateTimeInput } from './eventDate';
import { maskFromPrice, maskPrice, priceFromMask } from './price';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import LocalMoviesIcon from '@mui/icons-material/LocalMovies';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import NotesIcon from '@mui/icons-material/Notes';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '../../contexts/AuthContext';
import { Poster } from '../../components/PosterRow';
import { apiFetch } from '../../src/api';
import './manageEvents.css';


export type EventItem = {
  id: number;
  title: string;
  description: string | null;
  date: string;
  location: string;
  price: number;
  capacity: number;
  cancelled_at: string | null;
  tmdb_id: number | null;
  poster_url: string | null;
  organizer_id: number;
};

export default function ManageEventsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  // Estados para Edição
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    date: '',
    location: '',
    price: '',
    capacity: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState('');

  // Confirmação de cancelamento
  const [cancellingEvent, setCancellingEvent] = useState<EventItem | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const cancelBackButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!user?.id) return;

    void fetchOrganizerEvents();

    async function fetchOrganizerEvents() {
      setIsLoading(true);
      setError('');
      try {
        const response = await apiFetch('/events/mine');
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.detail ?? 'Não foi possível carregar seus eventos.');
        }
        const data = (await response.json()) as EventItem[];
        setEvents(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao buscar eventos.');
      } finally {
        setIsLoading(false);
      }
    }
  }, [user?.id]);



  function handleOpenEdit(event: EventItem) {
    setEditingEvent(event);
    setEditForm({
      title: event.title,
      description: event.description || '',
      date: toDateTimeInput(new Date(event.date)),
      location: event.location,
      price: maskFromPrice(event.price),
      capacity: String(event.capacity),
    });
    setEditError('');
  }

  function handleCloseEdit() {
    if (!isSaving) {
      setEditingEvent(null);
      setEditError('');
    }
  }

  async function handleUpdateEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingEvent) return;

    setIsSaving(true);
    setEditError('');
    try {
      const payload = {
        title: editForm.title,
        description: editForm.description || null,
        ...(editForm.date !== toDateTimeInput(new Date(editingEvent.date))
          ? { date: new Date(editForm.date).toISOString() } : {}),
        location: editForm.location,
        price: priceFromMask(editForm.price),
        capacity: Number(editForm.capacity),
      };

      const response = await apiFetch(`/events/${editingEvent.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? 'Erro ao atualizar o evento.');
      }

      const updated = (await response.json()) as EventItem;
      setEvents((prev) => prev.map((ev) => (ev.id === updated.id ? updated : ev)));
      setFeedbackSuccess('Evento atualizado com sucesso!');
      setEditingEvent(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erro ao atualizar evento.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCancelEvent() {
    if (!cancellingEvent) return;

    setIsCancelling(true);
    setCancelError('');
    try {
      const response = await apiFetch(`/events/${cancellingEvent.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? 'Não foi possível cancelar a sessão.');
      }

      const { cancelled_at } = await response.json() as { cancelled_at: string };
      setEvents((prev) => prev.map((event) => (
        event.id === cancellingEvent.id ? { ...event, cancelled_at } : event
      )));
      setFeedbackSuccess('Sessão cancelada. Os ingressos continuam no histórico.');
      setCancellingEvent(null);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Erro ao cancelar sessão.');
    } finally {
      setIsCancelling(false);
    }
  }

  function formatDateTime(iso: string): string {
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso)).replace('.', '');
    } catch {
      return iso;
    }
  }

  function formatPrice(val: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(val);
  }

  const filteredEvents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q)
    );
  }, [events, searchQuery]);

  if (user?.role !== 'ORGANIZER') return <Navigate to="/" replace />;

  return (
    <section className="manage-events-container">
      {/* ── BARRA SUPERIOR ── */}
      <div className="manage-header">
        <div>
          <Typography component="h1" className="manage-title">
            Gerenciar Sessões
          </Typography>
          <p className="manage-subtitle">
            Acompanhe, altere detalhes ou encerre suas sessões ativas
          </p>
        </div>

        <div className="manage-toolbar">
          <TextField size="small" placeholder="Filtrar sessões..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                     className="manage-search-input"
                     slotProps={{
                         htmlInput: { 'aria-label': 'Filtrar sessões' },
                         input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: 'var(--color-text-muted)' }} />
                                </InputAdornment>
                            ),
                         },
                     }}/>

          <Button variant="contained" className="btn-new-session" startIcon={<AddIcon />} onClick={() => navigate('/catalog')}>
            Nova Sessão
          </Button>
        </div>
      </div>

      {error && <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError('')}>{error}</Alert>}
      {feedbackSuccess && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setFeedbackSuccess('')}>
          {feedbackSuccess}
        </Alert>
      )}

      {/* ── CORPO DA LISTAGEM ── */}
      {isLoading ? (
        <div className="manage-loading">
          <CircularProgress />
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="manage-empty-state">
          <div className="manage-empty-icon">
            <EventBusyIcon />
          </div>
          <Typography sx={{ fontFamily: 'var(--font-title)', fontSize: '1.4rem', fontWeight: 600 }}>
            Nenhum evento encontrado
          </Typography>
          <Typography sx={{ color: 'var(--color-text-muted)', mt: 1, maxWidth: 440 }}>
            {searchQuery
              ? `Nenhum resultado corresponde à busca "${searchQuery}".`
              : 'Você ainda não cadastrou nenhuma sessão. Escolha um filme no catálogo para criar um novo evento.'}
          </Typography>
          {!searchQuery && (
            <Button
              variant="contained"
              sx={{ mt: 2.5 }}
              className="btn-new-session"
              startIcon={<AddIcon />}
              onClick={() => navigate('/catalog')}
            >
              Ir ao Catálogo
            </Button>
          )}
        </div>
      ) : (
        <div className="manage-grid">
          {filteredEvents.map((event) => (
            <Card className="manage-card" key={event.id}>
              <div className="manage-card-top">
                <div className="manage-poster"><Poster title={event.title} url={event.poster_url} /></div>
                <div className="manage-card-header-info">
                  <span className="manage-card-id">ID #{event.id}</span>
                  <Typography className="manage-card-title" title={event.title}>
                    {event.title}
                  </Typography>
                  <span className="manage-card-price">{formatPrice(event.price)}</span>
                  {event.cancelled_at && <Typography color="var(--color-danger)">Sessão cancelada</Typography>}
                </div>
              </div>

              <CardContent className="manage-card-body">
                <div className="manage-info-row">
                  <CalendarMonthIcon />
                  <span>{formatDateTime(event.date)}</span>
                </div>
                <div className="manage-info-row">
                  <LocationOnIcon />
                  <span title={event.location}>{event.location}</span>
                </div>
                <div className="manage-info-row">
                  <PeopleAltIcon />
                  <span>Capacidade: {event.capacity} lugares</span>
                </div>
                {event.description && (
                  <Typography className="manage-card-desc">
                    {event.description}
                  </Typography>
                )}
              </CardContent>

              {!event.cancelled_at && <div className="manage-card-actions">
                <Button variant="outlined" className="btn-card-edit" startIcon={<EditIcon />} onClick={() => handleOpenEdit(event)}>
                  Editar
                </Button>
                <Button variant="outlined" className="btn-card-delete" startIcon={<DeleteIcon />} onClick={() => { setCancelError(''); setCancellingEvent(event); }}>
                  Cancelar sessão
                </Button>
              </div>}
            </Card>
          ))}
        </div>
      )}

      {/* ── DIALOG DE EDIÇÃO ── */}
      <Dialog open={editingEvent !== null} onClose={handleCloseEdit} fullWidth maxWidth="sm" aria-labelledby="edit-session-title" slotProps={{ paper: { className: 'manage-dialog-paper' } }}>
        {editingEvent && (
          <form onSubmit={handleUpdateEvent}>
            <DialogTitle className="manage-dialog-title">
              <div className="manage-dialog-heading">
                <div className="manage-poster"><Poster title={editingEvent.title} url={editingEvent.poster_url} /></div>
                <span id="edit-session-title">Editar Sessão</span>
              </div>
              <IconButton aria-label="Fechar" onClick={handleCloseEdit} disabled={isSaving}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>

            <DialogContent className="manage-dialog-content">
              <Stack spacing={2.5}>
                <TextField label="Título do Evento" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required slotProps={{ input: { startAdornment: <InputAdornment position="start"><LocalMoviesIcon /></InputAdornment> } }}/>

                <div className="field-row">
                  <TextField label="Data e Hora" type="datetime-local" value={editForm.date} onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    required slotProps={{ input: { startAdornment: <InputAdornment position="start"><CalendarMonthIcon /></InputAdornment> } }}/>

                  <TextField label="Local da Sessão" value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    required slotProps={{ input: { startAdornment: <InputAdornment position="start"><LocationOnIcon /></InputAdornment> } }}/>
                </div>

                <div className="field-row">
                  <TextField label="Preço" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: maskPrice(e.target.value) })}
                    required slotProps={{ htmlInput: { inputMode: 'numeric', placeholder: 'R$ 0,00', autoComplete: 'off' }, input: { startAdornment: <InputAdornment position="start"><ConfirmationNumberIcon /></InputAdornment> } }}/>
                  <TextField label="Capacidade" type="number" value={editForm.capacity}
                             onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })} required
                             helperText="Só assentos livres podem ser retirados."
                             slotProps={{ htmlInput: { min: 1, max: Math.max(editingEvent.capacity, 100), step: 1 },
                                          input: { startAdornment: <InputAdornment position="start"><PeopleAltIcon /></InputAdornment> } }}/>
                </div>

                <TextField label="Descrição / Sinopse" multiline rows={3} value={editForm.description}
                           onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                           slotProps={{ input: { startAdornment: <InputAdornment position="start"><NotesIcon /></InputAdornment> } }}/>
              </Stack>

              {editError && (
                <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
                  {editError}
                </Alert>
              )}
            </DialogContent>

            <DialogActions className="manage-dialog-actions">
              <Button onClick={handleCloseEdit} disabled={isSaving} className="btn-dialog-cancel">
                Cancelar
              </Button>
              <Button type="submit" variant="contained" disabled={isSaving} startIcon={<CheckIcon />} className="btn-dialog-save">
                {isSaving ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      {/* ── DIALOG DE CONFIRMAÇÃO DE CANCELAMENTO ── */}
      <Dialog aria-labelledby="cancel-session-title" open={cancellingEvent !== null} onClose={() => !isCancelling && setCancellingEvent(null)} maxWidth="xs"
              slotProps={{
                paper: { className: 'manage-dialog-paper' },
                transition: { onEntered: () => cancelBackButton.current?.focus() },
              }}>
        <DialogTitle className="manage-dialog-title" id="cancel-session-title">
          Cancelar sessão?
        </DialogTitle>
        <DialogContent className="manage-dialog-content">
          <Typography sx={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
            A sessão <strong style={{ color: 'var(--color-text)' }}>{cancellingEvent?.title}</strong> sai do catálogo.
            Os ingressos válidos serão cancelados e continuarão no histórico dos clientes.
          </Typography>
          {cancelError && <Alert severity="error" sx={{ mt: 2 }}>{cancelError}</Alert>}
        </DialogContent>
        <DialogActions className="manage-dialog-actions">
          <Button
            onClick={() => setCancellingEvent(null)}
            disabled={isCancelling}
            ref={cancelBackButton}
            autoFocus
            className="btn-dialog-cancel"
          >
            Voltar
          </Button>
          <Button onClick={handleCancelEvent} disabled={isCancelling} sx={{ background: 'var(--color-danger) !important', color: 'var(--color-on-primary) !important',
                                                                          textTransform: 'none', fontWeight: 600, borderRadius: '9px', padding: '6px 18px'}}>
            {isCancelling ? 'Cancelando…' : 'Confirmar cancelamento'}
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
