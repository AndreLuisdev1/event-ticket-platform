import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MuiLink from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import EmailIcon from '@mui/icons-material/Email';
import LockIcon from '@mui/icons-material/Lock';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { ColorModeSwitch } from '../../components/ColorModeSwitch';
import { useAuth } from '../../contexts/AuthContext';
import AuthHero from './AuthHero';
import './auth.css';

export default function LoginPage() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const destination = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/catalog';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await login(email, password);
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof TypeError ? 'Não foi possível conectar ao servidor.' : requestError instanceof Error ? requestError.message : 'Não foi possível entrar.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <AuthHero />

        <section className="auth-form-panel">
          <ColorModeSwitch />
          <div className="auth-form-content">
            <h1>Entrar</h1>
            <p className="auth-subtitle">Entre para ver as sessões e seus ingressos.</p>

            <Stack component="form" className="auth-form" onSubmit={handleSubmit}>
              {sessionExpired && <Alert severity="info">Sua sessão expirou. Entre novamente para continuar.</Alert>}
              <TextField fullWidth label="E-mail" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setError(''); }} 
						   placeholder="seu@email.com" required autoComplete="email" slotProps={{ input: { startAdornment: <InputAdornment position="start"><EmailIcon /></InputAdornment> } }} />
              <TextField fullWidth label="Senha" type={showPassword ? 'text' : 'password'} value={password}
						   onChange={(event) => { setPassword(event.target.value); setError(''); }} placeholder="••••••••" 
						   required autoComplete="current-password" 
						   slotProps={{ htmlInput: { minLength: 6 }, input: { startAdornment: <InputAdornment position="start"><LockIcon /></InputAdornment>, endAdornment: (<InputAdornment position="end"><IconButton 
						   aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword((current) => !current)} 
						   edge="end">{showPassword ? <VisibilityOff /> : <Visibility />}</IconButton></InputAdornment>) } }} />
              {error && <Alert className="auth-error" severity="error">{error}</Alert>}
              <Button variant="contained" color="primary" type="submit" disabled={isLoading}>
                {isLoading ? 'Entrando...' : 'Entrar'}
              </Button>
            </Stack>

            <p className="auth-footer">
              Ainda não tem uma conta? <MuiLink component={Link} to="/register">Criar conta</MuiLink>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
