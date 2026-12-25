import { BrowserRouter } from 'react-router-dom';
import { AppRouter } from '../app/router';
import { AuthProvider } from '../contexts/AuthContext';
import { ColorModeProvider } from '../contexts/ColorModeContext';

export default function App() {
  return (
    <ColorModeProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </BrowserRouter>
    </ColorModeProvider>
  );
}
