import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import Navegador from './src/navegacion/Navegador';

import { configurarSesionExpirada } from './src/servicios/api';
const nav = createNavigationContainerRef();
configurarSesionExpirada(() => { if (nav.isReady()) nav.resetRoot({index:0,routes:[{name:'InicioSesion'}]}); });
export default function App() {
  return (
    <NavigationContainer ref={nav}>
      <Navegador />
    </NavigationContainer>
  );
}
