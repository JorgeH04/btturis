import cron from 'node-cron';
import Promotion from '../models/promotion.js';
import { sendPromosEmail } from '../utils/sendPromosEmail.js';

console.log('⏱️ Cron de promociones iniciado');

cron.schedule('* * * * *', async () => {
  try {
    const now = new Date();

    const promos = await Promotion.find({
      activo: true,
      enviado: false,
      fechaEnvio: { $lte: now }
    });

    if (!promos.length) return;

    for (const promo of promos) {
      console.log(`📢 Enviando promo: ${promo.titulo}`);

      await sendPromosEmail(promo);

      promo.enviado = true;
      promo.activo = false;
      await promo.save();

      console.log(`✅ Promo marcada como enviada`);
    }
  } catch (err) {
    console.error('❌ Error en cron de promos:', err.message);
  }
});
