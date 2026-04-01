import { Resend } from 'resend';
import User from '../models/user.js';

const resend = new Resend(process.env.RESEND_API_KEY);

export const sendPromosEmail = async (promo) => {
  const users = await User.find({
    email: { $exists: true, $ne: null }
  });

  if (!users.length) {
    console.log('⚠️ No hay usuarios con email registrado');
    return;
  }

  for (const user of users) {
    try {
      await resend.emails.send({
        from: 'Pizzería Tío Juan <onboarding@resend.dev>',
        to: user.email,
        subject: promo.titulo,
        html: `
          <h2>${promo.titulo}</h2>
          <p>Hola ${user.name || 'cliente'} 👋</p>
          <p>${promo.mensaje}</p>
          <br>
          <a href="https://wa.me/${user.telefono}"
             style="background:#25d366;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;">
             Pedir por WhatsApp
          </a>
        `
      });

      console.log(`📧 Promo enviada a ${user.email}`);
    } catch (err) {
      console.error(`❌ Error enviando a ${user.email}`, err.message);
    }
  }
};
