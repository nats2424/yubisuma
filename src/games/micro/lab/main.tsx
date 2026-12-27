import { createRoot } from 'react-dom/client';
import '../../../styles.css';
import './lab.css';
import './chore.css';
import './story.css';
import Lab from './Lab';

// 試作の入口（lab.html）。計測・通信・録画モードは読み込まない：試作を触った回数を本番の数字に混ぜないため
createRoot(document.getElementById('root')!).render(<Lab />);
