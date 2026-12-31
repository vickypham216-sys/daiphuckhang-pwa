import {createRoot} from 'react-dom/client'
import Mia from '../src/screens/Mia'
createRoot(document.getElementById('root')!).render(<Mia customers={[{id:'TEST01',TenKhach:'An',NoTien:2000000},{id:'TEST02',TenKhach:'Bình',NoTien:800000}]}/>)
