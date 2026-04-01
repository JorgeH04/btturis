import { createFlow } from '@builderbot/bot';
import welcomeFlow from './welcomeFlow.js'; // default import corregido

export default createFlow([welcomeFlow]);