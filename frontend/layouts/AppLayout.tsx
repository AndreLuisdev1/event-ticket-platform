import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import MenuIcon from '@mui/icons-material/Menu';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import EventIcon from '@mui/icons-material/Event';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import LogoutIcon from '@mui/icons-material/Logout';
import AddIcon from '@mui/icons-material/Add';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import { ColorModeSwitch } from '../components/ColorModeSwitch';
import { prefersReducedMotion } from '../components/motion';
import { scrollToTop } from '../components/smoothScroll';
import { useAuth } from '../contexts/AuthContext';
import './layout.css';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLElement>(null);
  const activeTab = useRef<HTMLSpanElement>(null);
  const screenReady = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    scrollToTop();
    screenReady.current?.();
    screenReady.current = null;
  }, [location.pathname]);

  useEffect(() => {
    // Direto no elemento: a rolagem não renderiza a página de novo.
    const update = () => header.current?.toggleAttribute('data-scrolled', window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useLayoutEffect(() => {
    // O recorte desliza até a aba atual. Também se ajusta quando a fonte carrega e muda as larguras.
    const place = () => {
      const tab = tabs.current!.querySelector<HTMLElement>('[aria-current]');
      const left = tab?.offsetLeft ?? 0;
      const right = tab ? tabs.current!.offsetWidth - left - tab.offsetWidth : tabs.current!.offsetWidth;
      activeTab.current!.style.clipPath = `inset(0 ${right}px 0 ${left}px round 99px)`;
    };
    place();
    const sizes = new ResizeObserver(place);
    sizes.observe(tabs.current!);
    return () => sizes.disconnect();
  }, [location.pathname]);

  function goTo(path: string) {
    if (path === location.pathname || !document.startViewTransition || prefersReducedMotion()) return navigate(path);
    document.startViewTransition(() => new Promise<void>((resolve) => { screenReady.current = resolve; navigate(path); }));
  }

  const navigation = user?.role === 'ORGANIZER'? 
    [
        { label: 'Catálogo de Filmes', path: '/catalog', icon: <EventIcon /> },
        { label: 'Gerenciar Eventos', path: '/manage-events', icon: <AddIcon /> },
        { label: 'Validar Ingressos', path: '/validate-tickets', icon: <QrCodeScannerIcon /> },
    ]
    : user?.role === 'GATEKEEPER'
    ? [{ label: 'Validar Ingressos', path: '/validate-tickets', icon: <QrCodeScannerIcon /> }]
    : [
        { label: 'Catálogo de Eventos', path: '/catalog', icon: <EventIcon /> },
        { label: 'Meus Ingressos', path: '/tickets', icon: <ConfirmationNumberIcon /> },
    ];

  const roleLabel = user?.role === 'ORGANIZER' ? 'Organizador' : user?.role === 'GATEKEEPER' ? 'Porteiro' : 'Cliente';

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const drawer = (
    <Box className="app-sidebar-content">
      <Box className="app-logo">Cine.Pass</Box>
      <Divider />
      <List className="app-navigation">
        {navigation.map((item) => (
          <ListItemButton className="app-navigation-item" key={item.path} selected={location.pathname === item.path} 
                          onClick={() => { goTo(item.path); setMobileOpen(false); }}>
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
      <Box className="app-user-area">
        <Divider />
        <Box className="app-user">
          <Avatar>{user?.name?.charAt(0)?.toUpperCase() || 'U'}</Avatar>
          <Box className="app-user-info">
            <Typography noWrap>{user?.name || 'Usuário'}</Typography>
            <Typography>{roleLabel}</Typography>
          </Box>
        </Box>
        <ListItemButton className="app-logout" onClick={handleLogout}>
          <ListItemIcon><LogoutIcon /></ListItemIcon>
            <ListItemText primary="Sair" />
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box className="app-layout">
      <Box component="header" className="app-header" ref={header}>
        <IconButton className="app-menu-button" color="inherit" aria-label="Abrir menu"
                    aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
          <MenuIcon />
        </IconButton>
        <span className="app-logo">Cine.Pass</span>
        <nav className="app-topnav" aria-label="Principal" ref={tabs}>
          <span className="app-topnav-active" ref={activeTab} />
          {navigation.map((item) => (
            <button key={item.path} type="button" aria-current={location.pathname === item.path ? 'page' : undefined}
                    onClick={() => goTo(item.path)}>{item.icon}{item.label}</button>
          ))}
        </nav>
        <div className="app-account">
          <ColorModeSwitch />
          <span className="app-user-name">{user?.name || 'Usuário'}<small>{roleLabel}</small></span>
          <button type="button" className="app-logout-button" onClick={handleLogout}>Sair</button>
        </div>
      </Box>
      <Drawer className="app-drawer" variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)} 
              ModalProps={{ keepMounted: true }}>{drawer}</Drawer>
      <Box component="main" className="app-main"><Outlet /></Box>
    </Box>
  );
}