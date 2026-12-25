import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EmailIcon from '@mui/icons-material/Email';
import LockIcon from '@mui/icons-material/Lock';
import PersonIcon from '@mui/icons-material/Person';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import MuiLink from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { ColorModeSwitch } from '../../components/ColorModeSwitch';
import { useAuth } from '../../contexts/AuthContext';
import AuthHero from './AuthHero';
import './auth.css';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmation: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (form.password !== form.confirmation) {
      setError('As senhas precisam ser iguais.');
      return;
    }

    setIsLoading(true);
    try {
      await register({ name: form.name, email: form.email, password: form.password });
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof TypeError ? 'Não foi possível conectar ao servidor.' : requestError instanceof Error ? requestError.message : 'Não foi possível criar sua conta.'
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
            <h1>Criar conta</h1>
            <p className="auth-subtitle">Cadastre-se para comprar ingressos.</p>

            <Stack component="form" className="auth-form" onSubmit={handleSubmit}>
              <TextField fullWidth label="Nome completo" value={form.name} onChange={(event) => updateField('name', event.target.value)} 
						   required autoComplete="name" slotProps={{ input: { startAdornment: <InputAdornment position="start"><PersonIcon /></InputAdornment> } }} />
              <TextField fullWidth label="E-mail" type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} 
						   required autoComplete="email" slotProps={{ input: { startAdornment: <InputAdornment position="start"><EmailIcon /></InputAdornment> } }} />
              
              <div className="auth-register-fields">
                <TextField fullWidth label="Senha" type="password" value={form.password} onChange={(event) => updateField('password', event.target.value)} 
				  			 required autoComplete="new-password" slotProps={{ htmlInput: { minLength: 6 }, input: { startAdornment: <InputAdornment position="start"><LockIcon /></InputAdornment> } }} />
                <TextField fullWidth label="Confirmar senha" type="password" value={form.confirmation} 
				  			 onChange={(event) => updateField('confirmation', event.target.value)} required autoComplete="new-password" 
							 slotProps={{ htmlInput: { minLength: 6 }, input: { startAdornment: <InputAdornment position="start"><LockIcon /></InputAdornment> } }} />
              </div>

              {error && <Alert className="auth-error" severity="error">{error}</Alert>}
              <Button variant="contained" color="primary" type="submit" disabled={isLoading}>
                {isLoading ? 'Criando...' : 'Criar conta'}
              </Button>
            </Stack>

            <p className="auth-footer">
              Já tem uma conta? <MuiLink component={Link} to="/login">Entrar</MuiLink>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}