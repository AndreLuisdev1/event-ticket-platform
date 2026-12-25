import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { dropConfetti, growFrom, readSpots, slideFrom } from '../../components/motion';
import type { Spots } from '../../components/motion';
import { DrawnCheck } from '../../components/DrawnCheck';
import { LoadingPosters, LoadingRow, LoadingSeats } from '../../components/Loading';
import { HallTitle, Poster, PosterRow } from '../../components/PosterRow';
import { apiFetch } from '../../src/api';
import './clientCatalog.css';


export type EventItem = {
  id: number;
  title: string;
  description: string | null;
  date: string;
  location: string;
  price: number;
  capacity: number;
  tmdb_id: number | null;
  poster_url: string | null;
};

type Seat = {
  id: number;
  seat_number: string;
  status: 'AVAILABLE' | 'HELD' | 'SOLD';
};

const simulationEnabled = import.meta.env.VITE_SIMULATED_PAYMENTS === 'true';
type SimulatedOrder = {
  id: string;
  status: 'CREATING' | 'PENDING' | 'APPROVED' | 'DECLINED' | 'EXPIRED';
};

async function sendSimulatedOrder(path: string, payload: object): Promise<SimulatedOrder> {
  const response = await apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? 'Não foi possível consultar o pedido. Tente novamente.');
  }
  return response.json();
}

/** A confirmação nasce no fim da janela, que pode estar rolada para cima. */
const showAlert = (alert: HTMLElement | null) => alert?.scrollIntoView({ block: 'nearest' });

async function releaseSeats(seatIds: number[]) {
  for (const seatId of seatIds) {
    await apiFetch('/seats/release', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seat_id: seatId }),
    }).catch(() => undefined);
  }
}

export default function ClientCatalogPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<number[]>([]);
  const [isLoadingSeats, setIsLoadingSeats] = useState(false);
  const [isBuying, setIsBuying] = useState(false);
  const [purchaseMessage, setPurchaseMessage] = useState('');
  const [purchaseError, setPurchaseError] = useState('');
  const [simulatedOrder, setSimulatedOrder] = useState<SimulatedOrder | null>(null);
  const approveButton = useRef<HTMLButtonElement>(null);
  const dialogOrigin = useRef<Element | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const spots = useRef<Spots | null>(null);

  useEffect(() => {
    if (simulatedOrder?.status === 'PENDING' && !isBuying) approveButton.current?.focus();
  }, [simulatedOrder?.status, isBuying]);

  useEffect(() => {
    void fetchEvents();
  }, []);

  async function fetchEvents() {
    setIsLoading(true);
    setError('');
    try {

      const response = await apiFetch(`/events`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? 'Não foi possível carregar as sessões.');
      }
      const data = (await response.json()) as EventItem[];
      setEvents(data.filter((event) => new Date(event.date).getTime() > Date.now()));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Erro ao carregar catálogo de eventos.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  // Filtragem local por título ou local do evento
  const filteredEvents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return events;
    return events.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q)
    );
  }, [events, searchQuery]);

  useLayoutEffect(() => {
    if (spots.current) slideFrom(spots.current, grid.current);
    spots.current = null;
  }, [filteredEvents]);

  // Formatação de data/hora amigável pt-BR (ex.: 15 de out., 20:30)
  function formatEventDate(isoDate: string): string {
    try {
      const parsed = new Date(isoDate);
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(parsed).replace('.', '');
    } catch {
      return isoDate;
    }
  }

  function formatCurrency(val: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(val);
  }

  function handleSelectEvent(eventId: number, origin: Element | null) {
    const event = events.find((item) => item.id === eventId);
    if (!event) return;
    dialogOrigin.current = origin;
    setSelectedEvent(event);
    setSeats([]);
    setSelectedSeatIds([]);
    setPurchaseMessage('');
    setPurchaseError('');
    setSimulatedOrder(null);
    setIsLoadingSeats(true);
    void loadSeats(event.id);
  }

  async function loadSeats(eventId: number) {
    try {
      const response = await apiFetch(`/events/${eventId}/seats`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.detail ?? 'Não foi possível carregar os assentos.');
      }
      setSeats((await response.json()) as Seat[]);
    } catch (requestError) {
      setPurchaseError(requestError instanceof Error ? requestError.message : 'Não foi possível carregar os assentos.');
    } finally {
      setIsLoadingSeats(false);
    }
  }

  function closePurchaseDialog() {
    if (!isBuying) setSelectedEvent(null);
  }

  function toggleSeat(seat: Seat) {
    if (seat.status !== 'AVAILABLE' || isBuying || simulatedOrder) return;
    if (!selectedSeatIds.includes(seat.id) && selectedSeatIds.length >= 6) {
      setPurchaseError('Selecione até 6 assentos por sessão.');
      return;
    }
    setPurchaseError('');
    setSelectedSeatIds((current) => current.includes(seat.id)
      ? current.filter((seatId) => seatId !== seat.id)
      : [...current, seat.id]);
  }

  async function handlePurchase() {
    if (!selectedEvent || selectedSeatIds.length === 0) return;
    setIsBuying(true);
    setPurchaseError('');
    setPurchaseMessage('');
    const heldSeatIds: number[] = [];
    let checkoutStarted = false;
    try {
      for (const seatId of simulatedOrder ? [] : selectedSeatIds) {
        const holdResponse = await apiFetch(`/seats/hold`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ seat_id: seatId }),
        });
        if (!holdResponse.ok) {
          const body = await holdResponse.json().catch(() => null);
          throw new Error(body?.detail ?? 'Um dos assentos não está mais disponível.');
        }
        heldSeatIds.push(seatId);
      }

      if (simulationEnabled) {
        const order = simulatedOrder ?? { id: crypto.randomUUID(), status: 'CREATING' };
        setSimulatedOrder(order);
        checkoutStarted = true;
        const result = await sendSimulatedOrder('/simulated-orders', {
          id: order.id, event_id: selectedEvent.id, seat_ids: selectedSeatIds, expected_price: selectedEvent.price,
        });
        await applySimulationResult(result, selectedEvent.id);
        return;
      }

      checkoutStarted = true;
      const checkoutResponse = await apiFetch(`/tickets/checkout/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: selectedEvent.id, seat_ids: heldSeatIds, expected_price: selectedEvent.price }),
      });
      if (!checkoutResponse.ok) {
        const body = await checkoutResponse.json().catch(() => null);
        if (checkoutResponse.status < 500) checkoutStarted = false;
        throw new Error(body?.detail ?? 'Não foi possível confirmar a compra. Consulte seus ingressos antes de tentar novamente.');
      }

      setPurchaseMessage(`${heldSeatIds.length} ${heldSeatIds.length === 1 ? 'ingresso comprado' : 'ingressos comprados'} com sucesso!`);
      dropConfetti();
      setSelectedSeatIds([]);
      await loadSeats(selectedEvent.id);
    } catch (requestError) {
      if (!checkoutStarted) await releaseSeats(heldSeatIds);
      setPurchaseError(checkoutStarted && !simulationEnabled
        ? 'Não foi possível confirmar o resultado. Consulte seus ingressos antes de tentar novamente.'
        : requestError instanceof Error ? requestError.message : 'Não foi possível concluir a compra.');
    } finally {
      setIsBuying(false);
    }
  }

  async function applySimulationResult(order: SimulatedOrder, eventId: number) {
    if (order.status === 'PENDING') {
      setSimulatedOrder(order);
      return;
    }
    if (order.status === 'APPROVED') {
      const count = selectedSeatIds.length;
      setPurchaseMessage(`Simulação aprovada. ${count} ${count === 1 ? 'ingresso de teste emitido' : 'ingressos de teste emitidos'}.`);
      dropConfetti();
    } else {
      await releaseSeats(selectedSeatIds);
      setPurchaseError(order.status === 'DECLINED'
        ? 'Simulação recusada. Selecione os assentos para tentar de novo.'
        : 'A reserva expirou ou a sessão mudou. Selecione os assentos novamente.');
    }
    setSimulatedOrder(null);
    setSelectedSeatIds([]);
    await loadSeats(eventId);
  }

  async function simulatePayment(outcome: 'approve' | 'decline') {
    if (!selectedEvent || simulatedOrder?.status !== 'PENDING' || isBuying) return;
    setIsBuying(true);
    setPurchaseError('');
    try {
      const result = await sendSimulatedOrder(`/simulated-orders/${simulatedOrder.id}/simulate`, { outcome });
      await applySimulationResult(result, selectedEvent.id);
    } catch {
      setPurchaseError('Resultado da simulação indisponível. Use um dos botões para consultar ou concluir o mesmo pedido.');
    } finally {
      setIsBuying(false);
    }
  }

  return (
    <section className="client-catalog">
      {isLoading && <LoadingRow />}
      {!isLoading && events.length > 0 && (
        <PosterRow items={events.map((event) => ({ id: event.id, title: event.title, posterUrl: event.poster_url }))}
                    onSelect={handleSelectEvent} covered={selectedEvent !== null}>
          {(id, open) => {
            const event = events.find((item) => item.id === id)!;
            return (
              <>
                <HallTitle key={event.id} title={event.title} />
                <div className="row-details">
                  <strong>{formatCurrency(event.price)}</strong>
                  <span><CalendarMonthIcon />{formatEventDate(event.date)}</span>
                  <span><LocationOnIcon />{event.location}</span>
                </div>
                <Button variant="contained" startIcon={<ConfirmationNumberIcon />} onClick={open}>Garantir Ingresso</Button>
              </>
            );
          }}
        </PosterRow>
      )}

      {/* ── SUB-CABEÇALHO COM BUSCA E CONTAGEM ── */}
      <div className="catalog-subhead">
        <div>
          <h2 className="catalog-grid-title">Sessões Disponíveis</h2>
          <span className="catalog-count">
            {isLoading ? 'Carregando sessões…' : `${filteredEvents.length} ${filteredEvents.length === 1 ? 'evento encontrado' : 'eventos encontrados'}`}
          </span>
        </div>

        <TextField
          value={searchQuery}
          onChange={(e) => { spots.current = readSpots(grid.current); setSearchQuery(e.target.value); }}
          placeholder="Buscar por filme ou cinema..."
          size="small"
          className="catalog-search-form search-reveal"
          slotProps={{
            htmlInput: { 'aria-label': 'Buscar sessões' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            },
          }}
        />
      </div>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      {isLoading ? (
        <LoadingPosters kind="event" count={8} />
      ) : filteredEvents.length === 0 ? (
        /* ── ESTADO VAZIO: NENHUM EVENTO ENCONTRADO OU CADASTRADO ── */
        <div className="catalog-empty-state">
          <div className="empty-icon-wrap">
            <EventBusyIcon />
          </div>
          <Typography className="empty-title">Nenhuma sessão disponível</Typography>
          <p className="empty-desc">
            {searchQuery
              ? `Não encontramos nenhum resultado para "${searchQuery}". Tente buscar por outro termo.`
              : 'Nenhum evento foi criado pelos organizadores até o momento. Fique atento, novas sessões serão publicadas em breve!'}
          </p>
        </div>
      ) : (
        /* ── GRID DOS EVENTOS ── */
        <div className="event-grid" ref={grid}>
          {filteredEvents.map((event) => (
            <Card className="event-card" key={event.id} data-id={event.id}>
              <div className="event-poster-wrap">
                <Poster title={event.title} url={event.poster_url} />
                <span className="event-price-badge">{formatCurrency(event.price)}</span>
              </div>

              <CardContent className="event-card-body">
                <Typography className="event-title" title={event.title}>
                  {event.title}
                </Typography>

                <div className="event-info-list">
                  <div className="event-info-item">
                    <CalendarMonthIcon />
                    <span>{formatEventDate(event.date)}</span>
                  </div>

                  <div className="event-info-item">
                    <LocationOnIcon />
                    <span title={event.location}>{event.location}</span>
                  </div>

                  <div className="event-info-item">
                    <PeopleAltIcon />
                    <span>{event.capacity} lugares máx.</span>
                  </div>
                </div>

                {event.description && (
                  <Typography className="event-overview">
                    {event.description}
                  </Typography>
                )}

                <Button
                  className="event-buy-btn"
                  variant="contained"
                  startIcon={<ConfirmationNumberIcon />}
                  onClick={(click) => handleSelectEvent(event.id, click.currentTarget.closest('.event-card')!.querySelector('.event-poster-wrap'))}
                >
                  Garantir Ingresso
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={selectedEvent !== null}
        onClose={closePurchaseDialog}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { className: 'purchase-dialog-paper' }, transition: growFrom(dialogOrigin) }}
      >
        {selectedEvent && (
          <>
            <DialogTitle className="purchase-dialog-title">
              <div>
                <h2>{selectedEvent.title}</h2>
              </div>
              <IconButton aria-label="Fechar" onClick={closePurchaseDialog} disabled={isBuying}>
                <CloseIcon />
              </IconButton>
            </DialogTitle>

            <DialogContent className="purchase-dialog-content">
              <div className="purchase-dialog-summary">
                <span><CalendarMonthIcon />{formatEventDate(selectedEvent.date)}</span>
                <span><LocationOnIcon />{selectedEvent.location}</span>
                <strong><ConfirmationNumberIcon />{formatCurrency(selectedEvent.price)} por assento</strong>
              </div>

              <Typography className="seat-selection-label">
                Escolha seus assentos
              </Typography>

              {isLoadingSeats ? (
                <LoadingSeats />
              ) : seats.length === 0 ? (
                <Alert severity="info">Nenhum assento foi cadastrado para este evento.</Alert>
              ) : (
                <div className="seat-grid" aria-label="Grid de assentos">
                  {seats.map((seat) => {
                    const isSelected = selectedSeatIds.includes(seat.id);
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        className={`seat-button seat-${seat.status.toLowerCase()}${isSelected ? ' seat-selected' : ''}`}
                        disabled={seat.status !== 'AVAILABLE' || isBuying || simulatedOrder !== null}
                        aria-label={`Assento ${seat.seat_number}, ${isSelected ? 'selecionado' : seat.status.toLowerCase()}`}
                        aria-pressed={isSelected}
                        onClick={() => toggleSeat(seat)}
                      >
                        {seat.seat_number}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="seat-legend">
                <span><i className="legend-dot legend-available" />Disponível</span>
                <span><i className="legend-dot legend-selected" />Selecionado</span>
                <span><i className="legend-dot legend-unavailable" />Indisponível</span>
              </div>

              {selectedSeatIds.length > 0 && (
                <div className="purchase-total">
                  <span>{selectedSeatIds.length} {selectedSeatIds.length === 1 ? 'assento' : 'assentos'}</span>
                  <strong>{formatCurrency(selectedEvent.price * selectedSeatIds.length)}</strong>
                </div>
              )}

              {purchaseError && <Alert className="purchase-alert" severity="error">{purchaseError}</Alert>}
              {purchaseMessage && <Alert className="purchase-alert" severity="success" icon={<DrawnCheck />} ref={showAlert}>{purchaseMessage}</Alert>}
              {simulationEnabled && (
                <Alert className="purchase-alert" severity="info" role="status">
                  {simulatedOrder?.status === 'PENDING'
                    ? 'Pedido de teste pendente. Escolha o resultado da simulação.'
                    : 'Ambiente de teste. Use sessões e contas fictícias. Nenhuma cobrança será feita.'}
                </Alert>
              )}
            </DialogContent>

            <DialogActions className="purchase-dialog-actions" sx={simulationEnabled ? { flexWrap: 'wrap' } : undefined}>
              <Button onClick={closePurchaseDialog} disabled={isBuying}>Fechar</Button>
              {simulationEnabled && simulatedOrder?.status === 'PENDING' ? (
                <>
                  <Button onClick={() => void simulatePayment('decline')} disabled={isBuying}>Simular recusa</Button>
                  <Button variant="contained" ref={approveButton} onClick={() => void simulatePayment('approve')} disabled={isBuying}>
                    {isBuying ? 'Consultando…' : 'Simular aprovação'}
                  </Button>
                </>
              ) : <Button
                variant="contained"
                startIcon={<ConfirmationNumberIcon />}
                onClick={() => void handlePurchase()}
                disabled={isBuying || selectedSeatIds.length === 0 || isLoadingSeats}
              >
                {isBuying ? 'Confirmando...' : simulationEnabled
                  ? simulatedOrder ? 'Consultar pedido de teste' : 'Criar pedido de teste'
                  : 'Confirmar compra'}
              </Button>}
            </DialogActions>
          </>
        )}
      </Dialog>
    </section>
  );
}
