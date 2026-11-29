import AppMode from './pages/AppMode';
import Showcase from './pages/Showcase';
import { useRoute } from './router';

export default function App() {
  const { route, demo } = useRoute();
  if (route === 'app') return <AppMode key={demo ? 'demo' : 'app'} demo={demo} />;
  return <Showcase />;
}
