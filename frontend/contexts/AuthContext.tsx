import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ACCESS_TOKEN_KEY, apiFetch, SESSION_EXPIRED } from '../src/api';


export type UserRole = 'CLIENT' | 'ORGANIZER' | 'GATEKEEPER';

export interface User {
	id: number;
	name: string;
	email: string;
	role: UserRole;
}

interface LoginResponse {
	access_token: string;
	token_type: string;
	user: User;
}

interface RegisterData {
	name: string;
	email: string;
	password: string;
}

interface AuthContextValue {
	user: User | null;
	isLoading: boolean;
	isAuthenticated: boolean;
	sessionExpired: boolean;
	login: (email: string, password: string) => Promise<void>;
	register: (data: RegisterData) => Promise<User>;
	logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function getErrorMessage(response: Response, fallback: string): Promise<string> {
	const body = await response.json().catch(() => null);
	return body?.detail ?? fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [sessionExpired, setSessionExpired] = useState(false);

	useEffect(() => {
		const expire = () => { setUser(null); setSessionExpired(true); };
		window.addEventListener(SESSION_EXPIRED, expire);
		const sync = (event: StorageEvent) => {
			if (event.key === ACCESS_TOKEN_KEY && !event.newValue) expire();
		};
		window.addEventListener('storage', sync);
		return () => {
			window.removeEventListener(SESSION_EXPIRED, expire);
			window.removeEventListener('storage', sync);
		};
	}, []);

	useEffect(() => {
		const token = localStorage.getItem(ACCESS_TOKEN_KEY);
		if (!token) {
			setIsLoading(false);
			return;
		}

		void apiFetch('/auth/me')
			.then(async (response) => {
				if (!response.ok) {
					return;
				}
				setUser(await response.json() as User);
			})
			.catch(() => undefined)
			.finally(() => setIsLoading(false));
	}, []);

	async function login(email: string, password: string) {
		const response = await apiFetch('/auth/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, password }),
		}, false);
		if (!response.ok) throw new Error(await getErrorMessage(response, 'Não foi possível entrar.'));

		const data = await response.json() as LoginResponse;
		localStorage.setItem(ACCESS_TOKEN_KEY, data.access_token);
		setSessionExpired(false);
		setUser(data.user);
	}

	async function register(data: RegisterData) {
		const response = await apiFetch('/auth/register', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(data),
		}, false);
		if (!response.ok) throw new Error(await getErrorMessage(response, 'Não foi possível criar sua conta.'));
		return await response.json() as User;
	}

	function logout() {
		localStorage.removeItem(ACCESS_TOKEN_KEY);
		setSessionExpired(false);
		setUser(null);
	}

	return <AuthContext.Provider value={{ user, isLoading, isAuthenticated: user !== null, sessionExpired, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider');
	return context;
}
