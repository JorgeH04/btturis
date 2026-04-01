// templates/welcomeFlow.js
import { addKeyword, EVENTS } from '@builderbot/bot';
import Tour from '../models/tour.js';
import Reserva from '../models/reserva.js';
import User from '../models/user.js';
import { TOURS_DATA } from '../models/toursData.js';
// import { sendReservaEmail } from '../utils/sendEmail.js';

/* =========================
   TEXTOS FIJOS
========================= */

const goodbyeText =
  "👋 ¡Hasta pronto!\n\n" +
  "Gracias por contactarte con *San Rafael Turismo* 🌄\n" +
  "Cuando quieras planificar tu próxima aventura, ¡acá estamos!";

const CATEGORIAS_LABEL = {
  vino:       '🍷 Vino & Bodegas',
  montaña:    '🏔️ Montaña & Nieve',
  aventura:   '🧗 Aventura',
  city_tour:  '🏙️ City Tour',
  naturaleza: '🌿 Naturaleza',
  cultural:   '🎭 Cultural'
};

const DURACION_LABEL = {
  medio_dia:    '🕓 Medio día',
  dia_completo: '☀️ Día completo'
};

/* =========================
   HELPER — obtener tours (BD o hardcoded)
========================= */

async function obtenerTours(filtro = {}) {
  try {
    const tours = await Tour.find({ activo: true, ...filtro }).lean();
    if (tours.length > 0) return tours;
  } catch (e) {
    console.warn('⚠️ BD no disponible, usando tours hardcodeados:', e.message);
  }

  // Fallback: filtrar sobre TOURS_DATA
  let datos = TOURS_DATA.filter(t => t.activo);
  if (filtro.categoria)  datos = datos.filter(t => t.categoria === filtro.categoria);
  if (filtro.duracion)   datos = datos.filter(t => t.duracion === filtro.duracion);
  if (filtro.$or) {
    // modalidad: privado/grupal/ambos
    const mod = filtro.$or.find(o => o.modalidad && o.modalidad !== 'ambos')?.modalidad;
    if (mod) datos = datos.filter(t => t.modalidad === mod || t.modalidad === 'ambos');
  }
  return datos;
}

/* =========================
   HELPERS — LISTAS WA
========================= */

async function enviarMenuPrincipal(ctxFn, telefono, bodyText = '¿En qué te puedo ayudar?') {
  return ctxFn.provider.sendList(telefono, {
    header: { type: 'text', text: '✈️ San Rafael Turismo' },
    body: { text: bodyText },
    footer: { text: 'Seleccioná una opción' },
    action: {
      button: 'Ver opciones',
      sections: [
        {
          title: 'Explorar y reservar',
          rows: [
            { id: 'buscar_tour',  title: '🗺️ Buscar experiencias',  description: 'Encontrá tu tour ideal' },
            { id: 'ver_catalogo', title: '📖 Ver catálogo completo', description: 'Todos los tours' },
            { id: 'mis_reservas', title: '📋 Mis consultas',          description: 'Historial de solicitudes' }
          ]
        },
        {
          title: 'Información',
          rows: [
            { id: 'horarios', title: '🕐 Horarios y contacto', description: 'Cómo comunicarse' },
            { id: 'agente',   title: '👤 Hablar con un asesor', description: 'Atención personalizada' },
            { id: 'salir',    title: '👋 Salir',                description: 'Cerrar conversación' }
          ]
        }
      ]
    }
  });
}

async function enviarCategorias(ctxFn, telefono, categorias, headerText = '🗺️ Tipo de experiencia', bodyText = '¿Qué tipo de experiencia buscás?') {
  const rows = categorias.map(c => ({
    id: `cat_${c}`,
    title: CATEGORIAS_LABEL[c] || c,
    description: ''
  }));
  rows.push({ id: 'cat_todas', title: '🌐 Todas las categorías', description: '' });
  rows.push({ id: 'volver',    title: '⬅️ Volver al menú',       description: '' });

  return ctxFn.provider.sendList(telefono, {
    header: { type: 'text', text: headerText },
    body: { text: bodyText },
    footer: { text: 'Categorías disponibles' },
    action: {
      button: 'Ver categorías',
      sections: [{ title: 'Experiencias', rows }]
    }
  });
}

async function enviarTours(ctxFn, telefono, tours, headerText = '🗺️ Tours disponibles') {
  const rows = tours.map((t, i) => ({
    id: `tour_${i}`,
    title: t.nombre.substring(0, 24),
    description: `${DURACION_LABEL[t.duracion] || t.duracion} — desde AR$${(t.precio.grupal || t.precio.privado || 0).toLocaleString()}`
  }));
  rows.push({ id: 'volver', title: '⬅️ Volver', description: '' });

  return ctxFn.provider.sendList(telefono, {
    header: { type: 'text', text: headerText },
    body: { text: 'Elegí un tour para ver los detalles' },
    footer: { text: `${tours.length} tour(s) encontrado(s)` },
    action: {
      button: 'Ver tours',
      sections: [{ title: 'Tours', rows }]
    }
  });
}

/* =========================
   FLOW PRINCIPAL
========================= */

const welcomeFlow = addKeyword(EVENTS.WELCOME)
  .addAction(async (ctx, ctxFn) => {
    const telefono = ctx.from;
    const state = await ctxFn.state.getMyState() || {};

    let input = '';
    if (ctx.body && typeof ctx.body === 'string') {
      input = ctx.body.trim().toLowerCase();
    }
    if (ctx.message?.listResponseMessage?.singleSelectReply?.selectedRowId) {
      input = ctx.message.listResponseMessage.singleSelectReply.selectedRowId.toLowerCase();
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔍 TELEFONO:', telefono);
    console.log('🔍 STEP:', state.step);
    console.log('🔍 INPUT:', input);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    /* ── SALIR ── */
    if (input === 'salir' || input === 'x') {
      await ctxFn.state.clear();
      return ctxFn.endFlow(goodbyeText);
    }

    /* ══════════════════════════════
       PASO 0 — BIENVENIDA
    ══════════════════════════════ */
    if (!state.step) {
      const user = await User.findOne({ telefono });

      if (user?.name) {
        await ctxFn.state.update({ step: 'menuPrincipal', nombre: user.name, email: user.email });
        return enviarMenuPrincipal(
          ctxFn, telefono,
          `¡Qué bueno verte de nuevo, *${user.name}*! 🙌\n\n¿En qué te puedo ayudar hoy?`
        );
      }

      await ctxFn.state.update({ step: 'pedirNombre' });
      return ctxFn.flowDynamic([{
        body:
          "✈️ ¡Bienvenido a *San Rafael Turismo*! 🌄\n\n" +
          "Somos especialistas en experiencias únicas: bodegas, montaña, aventura y mucho más.\n\n" +
          "Para comenzar, ¿cuál es tu nombre?"
      }]);
    }

    /* ══════════════════════════════
       PASO 1 — NOMBRE
    ══════════════════════════════ */
    if (state.step === 'pedirNombre') {
      const nombre = ctx.body.trim();

      let user = await User.findOne({ telefono });
      if (!user) user = await User.create({ telefono, name: nombre });
      else { user.name = nombre; await user.save(); }

      await ctxFn.state.update({ step: 'menuPrincipal', nombre });
      return enviarMenuPrincipal(
        ctxFn, telefono,
        `¡Un placer, *${nombre}*! 😊\n\nSoy tu asistente virtual. ¿Qué experiencia estás buscando?`
      );
    }

    /* ══════════════════════════════
       MENÚ PRINCIPAL
    ══════════════════════════════ */
    if (state.step === 'menuPrincipal') {

      if (input === 'buscar_tour') {
        const categorias = Object.keys(CATEGORIAS_LABEL);
        await ctxFn.state.update({ step: 'elegirCategoria', categorias });
        return enviarCategorias(ctxFn, telefono, categorias);
      }

      if (input === 'ver_catalogo') {
        const tours = await obtenerTours();
        await ctxFn.state.update({ step: 'verTour', tours, origen: 'catalogo' });
        return enviarTours(ctxFn, telefono, tours, '📖 Catálogo completo');
      }

      if (input === 'mis_reservas') {
        const reservas = await Reserva.find({ telefono })
          .sort({ createdAt: -1 }).limit(5).lean();

        if (!reservas.length) {
          await ctxFn.flowDynamic([{ body: '📋 Todavía no tenés consultas registradas.' }]);
          return enviarMenuPrincipal(ctxFn, telefono);
        }

        let texto = '📋 *Tus últimas consultas:*\n\n';
        reservas.forEach((r, i) => {
          const fecha = new Date(r.createdAt).toLocaleDateString('es-AR');
          texto += `${i + 1}. ${fecha} — ${r.tourNombre || r.tipoExperiencia || 'Consulta general'} (${r.estado})\n`;
        });

        await ctxFn.flowDynamic([{ body: texto }]);
        return enviarMenuPrincipal(ctxFn, telefono);
      }

      if (input === 'horarios') {
        await ctxFn.flowDynamic([{
          body:
            "🕐 *Horarios de atención:*\n\n" +
            "📅 Lunes a Viernes: 9:00 a 18:00 hs\n" +
            "📅 Sábados: 9:00 a 13:00 hs\n\n" +
            "📍 *Ubicación:* Mendoza, Argentina\n" +
            "📧 info@kahuak.com.ar\n" +
            "🌐 www.sanrafael.com.ar"
        }]);
        return enviarMenuPrincipal(ctxFn, telefono, '¿Puedo ayudarte con algo más?');
      }

      if (input === 'agente') {
        await ctxFn.flowDynamic([{
          body:
            "👤 *Atención personalizada*\n\n" +
            "En breve uno de nuestros asesores se pondrá en contacto con vos.\n\n" +
            "También podés escribirnos directamente a:\n" +
            "📧 info@sanrafael.com.ar"
        }]);
        return enviarMenuPrincipal(ctxFn, telefono);
      }

      return enviarMenuPrincipal(ctxFn, telefono, '🤔 No entendí eso. ¿Qué querés hacer?');
    }

    /* ══════════════════════════════
       ELEGIR CATEGORÍA
    ══════════════════════════════ */
    if (state.step === 'elegirCategoria') {
      if (input === 'volver') {
        await ctxFn.state.update({ step: 'menuPrincipal' });
        return enviarMenuPrincipal(ctxFn, telefono);
      }

      let categoriaElegida = null;
      if (input.startsWith('cat_')) {
        const slug = input.replace('cat_', '');
        if (slug === 'todas') categoriaElegida = 'todas';
        else if (CATEGORIAS_LABEL[slug]) categoriaElegida = slug;
      }

      if (!categoriaElegida) {
        await ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción de la lista.' }]);
        return enviarCategorias(ctxFn, telefono, state.categorias);
      }

      await ctxFn.state.update({ step: 'elegirDuracion', tipoExperiencia: categoriaElegida });

      return ctxFn.provider.sendList(telefono, {
        header: { type: 'text', text: '🕐 Duración del tour' },
        body: { text: '¿Preferís una experiencia de medio día o día completo?' },
        footer: { text: 'Seleccioná la duración' },
        action: {
          button: 'Elegir duración',
          sections: [{
            title: 'Duración',
            rows: [
              { id: 'dur_medio_dia',    title: '🕓 Medio día',    description: 'Aprox. 4 horas' },
              { id: 'dur_dia_completo', title: '☀️ Día completo', description: 'Aprox. 8 horas' },
              { id: 'dur_cualquiera',   title: '🔄 Me da igual',   description: 'Mostrar todos' },
              { id: 'volver',           title: '⬅️ Volver',        description: '' }
            ]
          }]
        }
      });
    }

    /* ══════════════════════════════
       ELEGIR DURACIÓN
    ══════════════════════════════ */
    if (state.step === 'elegirDuracion') {
      if (input === 'volver') {
        const categorias = Object.keys(CATEGORIAS_LABEL);
        await ctxFn.state.update({ step: 'elegirCategoria', categorias });
        return enviarCategorias(ctxFn, telefono, categorias);
      }

      let duracion = null;
      if (input === 'dur_medio_dia')    duracion = 'medio_dia';
      if (input === 'dur_dia_completo') duracion = 'dia_completo';
      if (input === 'dur_cualquiera')   duracion = null;

      if (!input.startsWith('dur_')) {
        return ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción de la lista.' }]);
      }

      await ctxFn.state.update({ step: 'elegirModalidad', duracion });

      return ctxFn.provider.sendList(telefono, {
        header: { type: 'text', text: '👥 Modalidad' },
        body: { text: '¿Preferís una experiencia privada o grupal?' },
        footer: { text: 'Seleccioná la modalidad' },
        action: {
          button: 'Elegir modalidad',
          sections: [{
            title: 'Modalidad',
            rows: [
              { id: 'mod_privado',    title: '🔒 Privado',      description: 'Solo para tu grupo' },
              { id: 'mod_grupal',     title: '👥 Grupal',       description: 'Con otras personas' },
              { id: 'mod_cualquiera', title: '🔄 Me da igual',   description: 'Mostrar todos' },
              { id: 'volver',         title: '⬅️ Volver',        description: '' }
            ]
          }]
        }
      });
    }

    /* ══════════════════════════════
       ELEGIR MODALIDAD
    ══════════════════════════════ */
    if (state.step === 'elegirModalidad') {
      if (input === 'volver') {
        await ctxFn.state.update({ step: 'elegirDuracion' });
        return ctxFn.provider.sendList(telefono, {
          header: { type: 'text', text: '🕐 Duración del tour' },
          body: { text: '¿Preferís una experiencia de medio día o día completo?' },
          footer: { text: 'Seleccioná la duración' },
          action: {
            button: 'Elegir duración',
            sections: [{
              title: 'Duración',
              rows: [
                { id: 'dur_medio_dia',    title: '🕓 Medio día',    description: 'Aprox. 4 horas' },
                { id: 'dur_dia_completo', title: '☀️ Día completo', description: 'Aprox. 8 horas' },
                { id: 'dur_cualquiera',   title: '🔄 Me da igual',   description: 'Mostrar todos' },
                { id: 'volver',           title: '⬅️ Volver',        description: '' }
              ]
            }]
          }
        });
      }

      let modalidad = null;
      if (input === 'mod_privado')    modalidad = 'privado';
      if (input === 'mod_grupal')     modalidad = 'grupal';
      if (input === 'mod_cualquiera') modalidad = null;

      if (!input.startsWith('mod_')) {
        return ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción de la lista.' }]);
      }

      await ctxFn.state.update({ step: 'pedirFecha', modalidad });

      return ctxFn.flowDynamic([{
        body:
          "📅 *¿Para cuándo estás pensando el viaje?*\n\n" +
          "Escribí una fecha aproximada, por ejemplo:\n" +
          "_\"15 de marzo\"_, _\"primera semana de abril\"_, _\"no sé todavía\"_"
      }]);
    }

    /* ══════════════════════════════
       PEDIR FECHA
    ══════════════════════════════ */
    if (state.step === 'pedirFecha') {
      const fechaViaje = ctx.body.trim();
      await ctxFn.state.update({ step: 'pedirPersonas', fechaViaje });

      return ctxFn.provider.sendList(telefono, {
        header: { type: 'text', text: '👥 Cantidad de personas' },
        body: { text: '¿Cuántas personas van a participar?' },
        footer: { text: 'Seleccioná o escribí la cantidad' },
        action: {
          button: 'Elegir cantidad',
          sections: [
            {
              title: 'Cantidad',
              rows: [
                { id: 'pers_1', title: '1️⃣ 1 persona',  description: '' },
                { id: 'pers_2', title: '2️⃣ 2 personas', description: '' },
                { id: 'pers_3', title: '3️⃣ 3 personas', description: '' },
                { id: 'pers_4', title: '4️⃣ 4 personas', description: '' },
                { id: 'pers_5', title: '5️⃣ 5 personas', description: '' }
              ]
            },
            {
              title: 'Más opciones',
              rows: [
                { id: 'pers_mas', title: '➕ Más de 5',      description: 'Escribir número' },
                { id: 'pers_ns',  title: '🤷 No sé todavía', description: '' }
              ]
            }
          ]
        }
      });
    }

    /* ══════════════════════════════
       PEDIR PERSONAS
    ══════════════════════════════ */
    if (state.step === 'pedirPersonas') {
      let cantPersonas = null;

      if (input.startsWith('pers_')) {
        const val = input.replace('pers_', '');
        if (!isNaN(parseInt(val))) cantPersonas = parseInt(val);
        else if (val === 'ns') cantPersonas = null;
        else if (val === 'mas') {
          await ctxFn.state.update({ step: 'pedirPersonasManual' });
          return ctxFn.flowDynamic([{ body: '✏️ Escribí cuántas personas son:' }]);
        }
      } else {
        const num = parseInt(ctx.body);
        if (!isNaN(num) && num > 0) cantPersonas = num;
      }

      await ctxFn.state.update({ step: 'mostrarTours', cantPersonas });
      return await buscarYMostrarTours(ctxFn, telefono, { ...state, cantPersonas });
    }

    /* ══════════════════════════════
       PERSONAS MANUAL
    ══════════════════════════════ */
    if (state.step === 'pedirPersonasManual') {
      const num = parseInt(ctx.body);
      const cantPersonas = !isNaN(num) && num > 0 ? num : null;
      await ctxFn.state.update({ step: 'mostrarTours', cantPersonas });
      return await buscarYMostrarTours(ctxFn, telefono, { ...state, cantPersonas });
    }

    /* ══════════════════════════════
       VER TOUR (detalle)
    ══════════════════════════════ */
    if (state.step === 'verTour' || state.step === 'mostrarTours') {
      if (input === 'volver') {
        await ctxFn.state.update({ step: 'menuPrincipal' });
        return enviarMenuPrincipal(ctxFn, telefono);
      }

      const tours = state.tours || [];
      let tourIndex = -1;
      if (input.startsWith('tour_')) {
        tourIndex = parseInt(input.replace('tour_', ''));
      }

      if (tourIndex >= 0 && tourIndex < tours.length) {
        const tour = tours[tourIndex];

        const precioGrupal  = tour.precio?.grupal  ? `AR$ ${tour.precio.grupal.toLocaleString()} por persona` : null;
        const precioPrivado = tour.precio?.privado ? `AR$ ${tour.precio.privado.toLocaleString()} por grupo`  : null;

        let detalleTexto =
          `🗺️ *${tour.nombre}*\n\n` +
          `${tour.descripcion}\n\n` +
          `⏱️ *Duración:* ${DURACION_LABEL[tour.duracion] || tour.duracion}\n`;

        if (tour.diasDisponibles) detalleTexto += `📅 *Días:* ${tour.diasDisponibles}\n`;
        if (tour.horario)         detalleTexto += `🕐 *Horario:* ${tour.horario}\n`;
        if (tour.minPersonas && tour.maxPersonas) {
          detalleTexto += `👥 *Grupos:* mín. ${tour.minPersonas} / máx. ${tour.maxPersonas} personas\n`;
        }
        if (tour.lugares?.length) {
          detalleTexto += `\n📍 *Lugares:* ${tour.lugares.join(' • ')}\n`;
        }
        if (tour.incluye?.length) {
          detalleTexto += `\n✅ *Incluye:*\n${tour.incluye.map(i => `  • ${i}`).join('\n')}\n`;
        }
        detalleTexto += `\n💰 *Precio:*\n`;
        if (precioGrupal)  detalleTexto += `  • Grupal: ${precioGrupal}\n`;
        if (precioPrivado) detalleTexto += `  • Privado: ${precioPrivado}\n`;
        if (!precioGrupal && !precioPrivado) detalleTexto += `  • Consultar precio\n`;

        await ctxFn.flowDynamic([{ body: detalleTexto }]);
        await ctxFn.state.update({ step: 'intencionReserva', tourSeleccionado: tour });

        return ctxFn.provider.sendList(telefono, {
          header: { type: 'text', text: `🌟 ${tour.nombre.substring(0, 24)}` },
          body: { text: '¿Qué querés hacer?' },
          footer: { text: 'Seleccioná una opción' },
          action: {
            button: 'Ver opciones',
            sections: [{
              title: 'Opciones',
              rows: [
                { id: 'reservar',        title: '🗓️ Quiero reservar',       description: 'Iniciar solicitud' },
                { id: 'mas_info',        title: '💬 Quiero más información',  description: 'Hablar con asesor' },
                { id: 'ver_otros_tours', title: '🔄 Ver otros tours',         description: '' },
                { id: 'volver_menu',     title: '⬅️ Volver al menú',          description: '' }
              ]
            }]
          }
        });
      }

      await ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí un tour de la lista.' }]);
      return enviarTours(ctxFn, telefono, tours);
    }

    /* ══════════════════════════════
       INTENCIÓN DE RESERVA
    ══════════════════════════════ */
    if (state.step === 'intencionReserva') {

      if (input === 'reservar') {
        if (state.nombre) {
          await ctxFn.state.update({ step: 'pedirEmail' });
          return ctxFn.flowDynamic([{
            body:
              `🗓️ *¡Genial, ${state.nombre}!*\n\n` +
              `Vamos a procesar tu solicitud para:\n` +
              `*${state.tourSeleccionado?.nombre}*\n\n` +
              `📧 ¿Cuál es tu email para enviarte la confirmación?\n` +
              `_(Podés escribir "no tengo" si preferís omitirlo)_`
          }]);
        }
        await ctxFn.state.update({ step: 'pedirNombreReserva' });
        return ctxFn.flowDynamic([{
          body: '🗓️ ¡Perfecto! Para gestionar tu reserva, ¿cuál es tu nombre completo?'
        }]);
      }

      if (input === 'mas_info') {
        const reserva = await Reserva.create({
          nombre: state.nombre || 'Sin nombre',
          telefono,
          email: state.email || null,
          tourId: state.tourSeleccionado?._id || null,
          tourNombre: state.tourSeleccionado?.nombre || null,
          tipoExperiencia: state.tipoExperiencia || null,
          fechaViaje: state.fechaViaje || null,
          cantPersonas: state.cantPersonas || null,
          modalidad: state.modalidad || null,
          duracion: state.duracion || null,
          estado: 'consulta'
        });
        // await sendReservaEmail(reserva);
        await ctxFn.state.clear();

        return ctxFn.endFlow(
          "💬 *¡Consulta registrada!*\n\n" +
          "Un asesor de *San Rafael Turismo* se pondrá en contacto con vos a la brevedad.\n\n" +
          "📧 info@sanarafael.com.ar\n" +
          "🌐 www.sanrafael.com.ar\n\n" +
          "¡Gracias por elegirnos! 🙏"
        );
      }

      if (input === 'ver_otros_tours') {
        const tours = await obtenerTours();
        await ctxFn.state.update({ step: 'verTour', tours, origen: 'otros' });
        return enviarTours(ctxFn, telefono, tours, '🗺️ Otros tours');
      }

      if (input === 'volver_menu') {
        await ctxFn.state.update({ step: 'menuPrincipal' });
        return enviarMenuPrincipal(ctxFn, telefono);
      }

      return ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción.' }]);
    }

    /* ══════════════════════════════
       NOMBRE PARA RESERVA
    ══════════════════════════════ */
    if (state.step === 'pedirNombreReserva') {
      const nombre = ctx.body.trim();
      let user = await User.findOne({ telefono });
      if (!user) user = await User.create({ telefono, name: nombre });
      else { user.name = nombre; await user.save(); }

      await ctxFn.state.update({ step: 'pedirEmail', nombre });
      return ctxFn.flowDynamic([{
        body:
          `📧 ¿Cuál es tu email, *${nombre}*?\n\n` +
          `_(Podés escribir "no tengo" si preferís omitirlo)_`
      }]);
    }

    /* ══════════════════════════════
       EMAIL
    ══════════════════════════════ */
    if (state.step === 'pedirEmail') {
      const emailInput = ctx.body.trim().toLowerCase();
      const email = (emailInput === 'no tengo' || emailInput === 'no' || emailInput === '-')
        ? null : ctx.body.trim();

      if (email) {
        const user = await User.findOne({ telefono });
        if (user) { user.email = email; await user.save(); }
      }

      await ctxFn.state.update({ step: 'pedirFechaReserva', email });

      // Si ya capturamos fecha en el flujo guiado, saltear
      if (state.fechaViaje) {
        await ctxFn.state.update({ step: 'pedirCantReserva' });
        return ctxFn.provider.sendList(telefono, {
          header: { type: 'text', text: '👥 Confirmar personas' },
          body: { text: `¿Seguís siendo ${state.cantPersonas ? state.cantPersonas + ' personas' : 'la misma cantidad'}?` },
          footer: { text: 'Confirmá la cantidad' },
          action: {
            button: 'Ver opciones',
            sections: [{
              title: 'Cantidad',
              rows: [
                { id: `pers_conf_${state.cantPersonas || 1}`, title: `✅ Sí, ${state.cantPersonas || 1} persona(s)`, description: '' },
                { id: 'pers_cambiar', title: '✏️ Cambiar cantidad', description: '' }
              ]
            }]
          }
        });
      }

      return ctxFn.flowDynamic([{
        body:
          "📅 *¿Para qué fecha querés la experiencia?*\n\n" +
          "Escribí la fecha o un período aproximado:\n" +
          "_Ej: \"20 de abril\", \"semana del 10 de mayo\"_"
      }]);
    }

    /* ══════════════════════════════
       FECHA RESERVA
    ══════════════════════════════ */
    if (state.step === 'pedirFechaReserva') {
      const fechaViaje = ctx.body.trim();
      await ctxFn.state.update({ step: 'pedirCantReserva', fechaViaje });

      return ctxFn.provider.sendList(telefono, {
        header: { type: 'text', text: '👥 Cantidad de personas' },
        body: { text: '¿Cuántas personas participarán?' },
        footer: { text: 'Seleccioná una opción' },
        action: {
          button: 'Elegir cantidad',
          sections: [
            {
              title: 'Cantidad',
              rows: [
                { id: 'pers_1', title: '1️⃣ 1 persona',  description: '' },
                { id: 'pers_2', title: '2️⃣ 2 personas', description: '' },
                { id: 'pers_3', title: '3️⃣ 3 personas', description: '' },
                { id: 'pers_4', title: '4️⃣ 4 personas', description: '' },
                { id: 'pers_5', title: '5️⃣ 5 personas', description: '' }
              ]
            },
            {
              title: 'Más opciones',
              rows: [
                { id: 'pers_mas', title: '➕ Más de 5',      description: '' },
                { id: 'pers_ns',  title: '🤷 No sé todavía', description: '' }
              ]
            }
          ]
        }
      });
    }

    /* ══════════════════════════════
       CANTIDAD PARA RESERVA
    ══════════════════════════════ */
    if (state.step === 'pedirCantReserva') {
      let cantPersonas = state.cantPersonas;

      if (input.startsWith('pers_conf_')) {
        cantPersonas = parseInt(input.replace('pers_conf_', '')) || cantPersonas;
      } else if (input === 'pers_cambiar') {
        await ctxFn.state.update({ step: 'pedirCantReservaManual' });
        return ctxFn.flowDynamic([{ body: '✏️ Escribí la cantidad de personas:' }]);
      } else if (input.startsWith('pers_')) {
        const val = input.replace('pers_', '');
        if (!isNaN(parseInt(val))) cantPersonas = parseInt(val);
        else if (val === 'mas') {
          await ctxFn.state.update({ step: 'pedirCantReservaManual' });
          return ctxFn.flowDynamic([{ body: '✏️ Escribí la cantidad de personas:' }]);
        }
      } else {
        const num = parseInt(ctx.body);
        if (!isNaN(num) && num > 0) cantPersonas = num;
      }

      await ctxFn.state.update({ step: 'pedirNotas', cantPersonas });
      return ctxFn.flowDynamic([{
        body:
          "📝 *¿Alguna consulta o comentario adicional?*\n\n" +
          "Por ejemplo: alergias, necesidades especiales, celebraciones...\n\n" +
          "_(Podés escribir \"no\" si no tenés ninguna)_"
      }]);
    }

    /* ══════════════════════════════
       CANTIDAD MANUAL RESERVA
    ══════════════════════════════ */
    if (state.step === 'pedirCantReservaManual') {
      const num = parseInt(ctx.body);
      const cantPersonas = !isNaN(num) && num > 0 ? num : state.cantPersonas;
      await ctxFn.state.update({ step: 'pedirNotas', cantPersonas });
      return ctxFn.flowDynamic([{
        body: "📝 *¿Algún comentario adicional?*\n\n_(Escribí \"no\" si no tenés ninguno)_"
      }]);
    }

    /* ══════════════════════════════
       NOTAS / COMENTARIOS
    ══════════════════════════════ */
    if (state.step === 'pedirNotas') {
      const notasInput = ctx.body.trim().toLowerCase();
      const notas = (notasInput === 'no' || notasInput === '-' || notasInput === 'ninguna')
        ? null : ctx.body.trim();

      const reserva = await Reserva.create({
        nombre: state.nombre,
        telefono,
        email: state.email || null,
        tourId: state.tourSeleccionado?._id || null,
        tourNombre: state.tourSeleccionado?.nombre || null,
        tipoExperiencia: state.tipoExperiencia || null,
        fechaViaje: state.fechaViaje || null,
        cantPersonas: state.cantPersonas || null,
        modalidad: state.modalidad || null,
        duracion: state.duracion || null,
        notas,
        estado: 'reserva_solicitada'
      });

      // await sendReservaEmail(reserva);
      await ctxFn.state.clear();

      return ctxFn.endFlow(
        "🎉 *¡Solicitud de reserva enviada!*\n\n" +
        `Tour: *${reserva.tourNombre || 'Consulta general'}*\n` +
        `📅 Fecha: ${reserva.fechaViaje || 'A coordinar'}\n` +
        `👥 Personas: ${reserva.cantPersonas || 'A confirmar'}\n\n` +
        "Nuestro equipo te contactará a la brevedad para confirmar disponibilidad y coordinar el pago.\n\n" +
        "📧 info@sanrafael.com.ar\n" +
        "🌐 www.sanrafael.com.ar\n\n" +
        "¡Gracias por elegirnos! ✈️🌄"
      );
    }

    /* ══════════════════════════════
       FALLBACK GLOBAL
    ══════════════════════════════ */
    console.log('⚠️ FALLBACK GLOBAL. Step:', state.step, '| Input:', input);
    await ctxFn.state.update({ step: 'menuPrincipal' });
    return enviarMenuPrincipal(ctxFn, telefono, '🤔 No entendí eso. ¿En qué te puedo ayudar?');
  });

/* =========================
   FUNCIÓN AUXILIAR — BUSCAR TOURS
========================= */
async function buscarYMostrarTours(ctxFn, telefono, state) {
  const filtro = { activo: true };

  if (state.tipoExperiencia && state.tipoExperiencia !== 'todas') {
    filtro.categoria = state.tipoExperiencia;
  }
  if (state.duracion) {
    filtro.duracion = state.duracion;
  }
  if (state.modalidad) {
    filtro.$or = [{ modalidad: state.modalidad }, { modalidad: 'ambos' }];
  }

  const tours = await obtenerTours(filtro);

  if (!tours.length) {
    await ctxFn.flowDynamic([{
      body:
        "😕 No encontramos tours que coincidan con tus preferencias.\n\n" +
        "¡Pero no te preocupes! Un asesor puede ayudarte a armar una experiencia personalizada."
    }]);
    await ctxFn.state.update({ step: 'menuPrincipal' });
    return enviarMenuPrincipal(ctxFn, telefono, '¿Qué querés hacer?');
  }

  await ctxFn.flowDynamic([{
    body: `🔍 Encontramos *${tours.length} tour(s)* que se ajustan a lo que buscás:`
  }]);

  await ctxFn.state.update({ step: 'mostrarTours', tours });
  return enviarTours(ctxFn, telefono, tours, '🗺️ Tours recomendados para vos');
}

export default welcomeFlow;


// // templates/welcomeFlow.js
// import { addKeyword, EVENTS } from '@builderbot/bot';
// import Tour from '../models/tour.js';
// import Reserva from '../models/reserva.js';
// import User from '../models/user.js';
// //import { sendReservaEmail } from '../utils/sendEmail.js';

// /* =========================
//    TEXTOS FIJOS
// ========================= */

// const goodbyeText =
//   "👋 ¡Hasta pronto!\n\n" +
//   "Gracias por contactarte con *Kahuak Turismo* 🌄\n" +
//   "Cuando quieras planificar tu próxima aventura, ¡acá estamos!";

// const CATEGORIAS_LABEL = {
//   vino:       '🍷 Vino & Bodegas',
//   montaña:    '🏔️ Montaña & Nieve',
//   aventura:   '🧗 Aventura',
//   city_tour:  '🏙️ City Tour',
//   naturaleza: '🌿 Naturaleza',
//   cultural:   '🎭 Cultural'
// };

// const DURACION_LABEL = {
//   medio_dia:    '🕓 Medio día',
//   dia_completo: '☀️ Día completo'
// };

// const MODALIDAD_LABEL = {
//   privado: '🔒 Privado',
//   grupal:  '👥 Grupal'
// };

// /* =========================
//    HELPERS — LISTAS WA
// ========================= */

// async function enviarMenuPrincipal(ctxFn, telefono, bodyText = '¿En qué te puedo ayudar?') {
//   return ctxFn.provider.sendList(telefono, {
//     header: { type: 'text', text: '✈️ San Rafael Turismo' },
//     body: { text: bodyText },
//     footer: { text: 'Seleccioná una opción' },
//     action: {
//       button: 'Ver opciones',
//       sections: [
//         {
//           title: 'Explorar y reservar',
//           rows: [
//             { id: 'buscar_tour',   title: '🗺️ Buscar experiencias', description: 'Encontrá tu tour ideal' },
//             { id: 'ver_catalogo',  title: '📖 Ver catálogo completo', description: 'Todos los tours' },
//             { id: 'mis_reservas',  title: '📋 Mis consultas',         description: 'Historial de solicitudes' }
//           ]
//         },
//         {
//           title: 'Información',
//           rows: [
//             { id: 'horarios',  title: '🕐 Horarios y contacto', description: 'Cómo comunicarse' },
//             { id: 'agente',    title: '👤 Hablar con un asesor',  description: 'Atención personalizada' },
//             { id: 'salir',     title: '👋 Salir',                 description: 'Cerrar conversación' }
//           ]
//         }
//       ]
//     }
//   });
// }

// async function enviarCategorias(ctxFn, telefono, categorias, headerText = '🗺️ Tipo de experiencia', bodyText = '¿Qué tipo de experiencia buscás?') {
//   const rows = categorias.map((c) => ({
//     id: `cat_${c}`,
//     title: CATEGORIAS_LABEL[c] || c,
//     description: ''
//   }));
//   rows.push({ id: 'cat_todas', title: '🌐 Todas las categorías', description: '' });
//   rows.push({ id: 'volver', title: '⬅️ Volver al menú', description: '' });

//   return ctxFn.provider.sendList(telefono, {
//     header: { type: 'text', text: headerText },
//     body: { text: bodyText },
//     footer: { text: 'Categorías disponibles' },
//     action: {
//       button: 'Ver categorías',
//       sections: [{ title: 'Experiencias', rows }]
//     }
//   });
// }

// async function enviarTours(ctxFn, telefono, tours, headerText = '🗺️ Tours disponibles') {
//   const rows = tours.map((t, i) => ({
//     id: `tour_${i}`,
//     title: t.nombre.substring(0, 24),
//     description: `${DURACION_LABEL[t.duracion] || t.duracion} — desde $${(t.precio.grupal || t.precio.privado || 0).toLocaleString()}`
//   }));
//   rows.push({ id: 'volver', title: '⬅️ Volver', description: '' });

//   return ctxFn.provider.sendList(telefono, {
//     header: { type: 'text', text: headerText },
//     body: { text: 'Elegí un tour para ver los detalles' },
//     footer: { text: `${tours.length} tour(s) encontrado(s)` },
//     action: {
//       button: 'Ver tours',
//       sections: [{ title: 'Tours', rows }]
//     }
//   });
// }

// /* =========================
//    FLOW PRINCIPAL
// ========================= */

// const welcomeFlow = addKeyword(EVENTS.WELCOME)
//   .addAction(async (ctx, ctxFn) => {
//     const telefono = ctx.from;
//     const state = await ctxFn.state.getMyState() || {};

//     let input = '';
//     if (ctx.body && typeof ctx.body === 'string') {
//       input = ctx.body.trim().toLowerCase();
//     }
//     if (ctx.message?.listResponseMessage?.singleSelectReply?.selectedRowId) {
//       input = ctx.message.listResponseMessage.singleSelectReply.selectedRowId.toLowerCase();
//     }

//     console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
//     console.log('🔍 TELEFONO:', telefono);
//     console.log('🔍 STEP:', state.step);
//     console.log('🔍 INPUT:', input);
//     console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

//     /* ── SALIR ── */
//     if (input === 'salir' || input === 'x') {
//       await ctxFn.state.clear();
//       return ctxFn.endFlow(goodbyeText);
//     }

//     /* ══════════════════════════════
//        PASO 0 — BIENVENIDA
//     ══════════════════════════════ */
//     if (!state.step) {
//       const user = await User.findOne({ telefono });

//       if (user?.name) {
//         await ctxFn.state.update({ step: 'menuPrincipal', nombre: user.name, email: user.email });
//         return enviarMenuPrincipal(
//           ctxFn, telefono,
//           `¡Qué bueno verte de nuevo, *${user.name}*! 🙌\n\n¿En qué te puedo ayudar hoy?`
//         );
//       }

//       await ctxFn.state.update({ step: 'pedirNombre' });
//       return ctxFn.flowDynamic([{
//         body:
//           "✈️ ¡Bienvenido a *San Rafael Turismo*! 🌄\n\n" +
//           "Somos especialistas en experiencias únicas: bodegas, montaña, aventura y mucho más.\n\n" +
//           "Para comenzar, ¿cuál es tu nombre?"
//       }]);
//     }

//     /* ══════════════════════════════
//        PASO 1 — NOMBRE
//     ══════════════════════════════ */
//     if (state.step === 'pedirNombre') {
//       const nombre = ctx.body.trim();

//       let user = await User.findOne({ telefono });
//       if (!user) user = await User.create({ telefono, name: nombre });
//       else { user.name = nombre; await user.save(); }

//       await ctxFn.state.update({ step: 'menuPrincipal', nombre });
//       return enviarMenuPrincipal(
//         ctxFn, telefono,
//         `¡Un placer, *${nombre}*! 😊\n\nSoy tu asistente virtual. ¿Qué experiencia estás buscando?`
//       );
//     }

//     /* ══════════════════════════════
//        MENÚ PRINCIPAL
//     ══════════════════════════════ */
//     if (state.step === 'menuPrincipal') {

//       /* — BUSCAR TOUR (flujo guiado) — */
//       if (input === 'buscar_tour') {
//         const categorias = Object.keys(CATEGORIAS_LABEL);
//         await ctxFn.state.update({ step: 'elegirCategoria', categorias });
//         return enviarCategorias(ctxFn, telefono, categorias);
//       }

//       /* — VER CATÁLOGO COMPLETO — */
//       if (input === 'ver_catalogo') {
//         const tours = await Tour.find({ activo: true }).lean();
//         if (!tours.length) {
//           await ctxFn.flowDynamic([{ body: '😕 Por el momento no tenemos tours cargados. Consultá con un asesor.' }]);
//           return enviarMenuPrincipal(ctxFn, telefono);
//         }
//         await ctxFn.state.update({ step: 'verTour', tours, origen: 'catalogo' });
//         return enviarTours(ctxFn, telefono, tours, '📖 Catálogo completo');
//       }

//       /* — MIS RESERVAS — */
//       if (input === 'mis_reservas') {
//         const reservas = await Reserva.find({ telefono })
//           .sort({ createdAt: -1 }).limit(5).lean();

//         if (!reservas.length) {
//           await ctxFn.flowDynamic([{ body: '📋 Todavía no tenés consultas registradas.' }]);
//           return enviarMenuPrincipal(ctxFn, telefono);
//         }

//         let texto = '📋 *Tus últimas consultas:*\n\n';
//         reservas.forEach((r, i) => {
//           const fecha = new Date(r.createdAt).toLocaleDateString('es-AR');
//           texto += `${i + 1}. ${fecha} — ${r.tourNombre || r.tipoExperiencia || 'Consulta general'} (${r.estado})\n`;
//         });

//         await ctxFn.flowDynamic([{ body: texto }]);
//         return enviarMenuPrincipal(ctxFn, telefono);
//       }

//       /* — HORARIOS — */
//       if (input === 'horarios') {
//         await ctxFn.flowDynamic([{
//           body:
//             "🕐 *Horarios de atención:*\n\n" +
//             "📅 Lunes a Viernes: 9:00 a 18:00 hs\n" +
//             "📅 Sábados: 9:00 a 13:00 hs\n\n" +
//             "📍 *Ubicación:* Mendoza, Argentina\n" +
//             "📧 info@sanrafael.com.ar\n" +
//             "🌐 www.sanrafael.com.ar"
//         }]);
//         return enviarMenuPrincipal(ctxFn, telefono, '¿Puedo ayudarte con algo más?');
//       }

//       /* — AGENTE — */
//       if (input === 'agente') {
//         await ctxFn.flowDynamic([{
//           body:
//             "👤 *Atención personalizada*\n\n" +
//             "En breve uno de nuestros asesores se pondrá en contacto con vos.\n\n" +
//             "También podés escribirnos directamente a:\n" +
//             "📧 info@sanrafael.com.ar"
//         }]);
//         return enviarMenuPrincipal(ctxFn, telefono);
//       }

//       return enviarMenuPrincipal(ctxFn, telefono, '🤔 No entendí eso. ¿Qué querés hacer?');
//     }

//     /* ══════════════════════════════
//        ELEGIR CATEGORÍA
//     ══════════════════════════════ */
//     if (state.step === 'elegirCategoria') {
//       if (input === 'volver') {
//         await ctxFn.state.update({ step: 'menuPrincipal' });
//         return enviarMenuPrincipal(ctxFn, telefono);
//       }

//       let categoriaElegida = null;

//       if (input.startsWith('cat_')) {
//         const slug = input.replace('cat_', '');
//         if (slug === 'todas') categoriaElegida = 'todas';
//         else if (CATEGORIAS_LABEL[slug]) categoriaElegida = slug;
//       }

//       if (!categoriaElegida) {
//         await ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción de la lista.' }]);
//         return enviarCategorias(ctxFn, telefono, state.categorias);
//       }

//       await ctxFn.state.update({ step: 'elegirDuracion', tipoExperiencia: categoriaElegida });

//       return ctxFn.provider.sendList(telefono, {
//         header: { type: 'text', text: '🕐 Duración del tour' },
//         body: { text: '¿Preferís una experiencia de medio día o día completo?' },
//         footer: { text: 'Seleccioná la duración' },
//         action: {
//           button: 'Elegir duración',
//           sections: [{
//             title: 'Duración',
//             rows: [
//               { id: 'dur_medio_dia',    title: '🕓 Medio día',    description: 'Aprox. 4 horas' },
//               { id: 'dur_dia_completo', title: '☀️ Día completo', description: 'Aprox. 8 horas' },
//               { id: 'dur_cualquiera',   title: '🔄 Me da igual',   description: 'Mostrar todos' },
//               { id: 'volver',           title: '⬅️ Volver',        description: '' }
//             ]
//           }]
//         }
//       });
//     }

//     /* ══════════════════════════════
//        ELEGIR DURACIÓN
//     ══════════════════════════════ */
//     if (state.step === 'elegirDuracion') {
//       if (input === 'volver') {
//         const categorias = Object.keys(CATEGORIAS_LABEL);
//         await ctxFn.state.update({ step: 'elegirCategoria', categorias });
//         return enviarCategorias(ctxFn, telefono, categorias);
//       }

//       let duracion = null;
//       if (input === 'dur_medio_dia')    duracion = 'medio_dia';
//       if (input === 'dur_dia_completo') duracion = 'dia_completo';
//       if (input === 'dur_cualquiera')   duracion = null;  // sin filtro

//       if (!input.startsWith('dur_') && input !== 'dur_cualquiera') {
//         return ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción de la lista.' }]);
//       }

//       await ctxFn.state.update({ step: 'elegirModalidad', duracion });

//       return ctxFn.provider.sendList(telefono, {
//         header: { type: 'text', text: '👥 Modalidad' },
//         body: { text: '¿Preferís una experiencia privada o grupal?' },
//         footer: { text: 'Seleccioná la modalidad' },
//         action: {
//           button: 'Elegir modalidad',
//           sections: [{
//             title: 'Modalidad',
//             rows: [
//               { id: 'mod_privado',    title: '🔒 Privado',       description: 'Solo para tu grupo' },
//               { id: 'mod_grupal',     title: '👥 Grupal',        description: 'Con otras personas' },
//               { id: 'mod_cualquiera', title: '🔄 Me da igual',    description: 'Mostrar todos' },
//               { id: 'volver',         title: '⬅️ Volver',         description: '' }
//             ]
//           }]
//         }
//       });
//     }

//     /* ══════════════════════════════
//        ELEGIR MODALIDAD
//     ══════════════════════════════ */
//     if (state.step === 'elegirModalidad') {
//       if (input === 'volver') {
//         await ctxFn.state.update({ step: 'elegirDuracion' });
//         return ctxFn.provider.sendList(telefono, {
//           header: { type: 'text', text: '🕐 Duración del tour' },
//           body: { text: '¿Preferís una experiencia de medio día o día completo?' },
//           footer: { text: 'Seleccioná la duración' },
//           action: {
//             button: 'Elegir duración',
//             sections: [{
//               title: 'Duración',
//               rows: [
//                 { id: 'dur_medio_dia',    title: '🕓 Medio día',    description: 'Aprox. 4 horas' },
//                 { id: 'dur_dia_completo', title: '☀️ Día completo', description: 'Aprox. 8 horas' },
//                 { id: 'dur_cualquiera',   title: '🔄 Me da igual',   description: 'Mostrar todos' },
//                 { id: 'volver',           title: '⬅️ Volver',        description: '' }
//               ]
//             }]
//           }
//         });
//       }

//       let modalidad = null;
//       if (input === 'mod_privado')    modalidad = 'privado';
//       if (input === 'mod_grupal')     modalidad = 'grupal';
//       if (input === 'mod_cualquiera') modalidad = null;

//       if (!input.startsWith('mod_') && input !== 'mod_cualquiera') {
//         return ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción de la lista.' }]);
//       }

//       await ctxFn.state.update({ step: 'pedirFecha', modalidad });

//       return ctxFn.flowDynamic([{
//         body:
//           "📅 *¿Para cuándo estás pensando el viaje?*\n\n" +
//           "Escribí una fecha aproximada, por ejemplo:\n" +
//           "_\"15 de marzo\"_, _\"primera semana de abril\"_, _\"no sé todavía\"_"
//       }]);
//     }

//     /* ══════════════════════════════
//        PEDIR FECHA
//     ══════════════════════════════ */
//     if (state.step === 'pedirFecha') {
//       const fechaViaje = ctx.body.trim();
//       await ctxFn.state.update({ step: 'pedirPersonas', fechaViaje });

//       return ctxFn.provider.sendList(telefono, {
//         header: { type: 'text', text: '👥 Cantidad de personas' },
//         body: { text: '¿Cuántas personas van a participar?' },
//         footer: { text: 'Seleccioná o escribí la cantidad' },
//         action: {
//           button: 'Elegir cantidad',
//           sections: [
//             {
//               title: 'Cantidad',
//               rows: [
//                 { id: 'pers_1',  title: '1️⃣ 1 persona',       description: '' },
//                 { id: 'pers_2',  title: '2️⃣ 2 personas',      description: '' },
//                 { id: 'pers_3',  title: '3️⃣ 3 personas',      description: '' },
//                 { id: 'pers_4',  title: '4️⃣ 4 personas',      description: '' },
//                 { id: 'pers_5',  title: '5️⃣ 5 personas',      description: '' }
//               ]
//             },
//             {
//               title: 'Más opciones',
//               rows: [
//                 { id: 'pers_mas', title: '➕ Más de 5',         description: 'Escribir número' },
//                 { id: 'pers_ns',  title: '🤷 No sé todavía',    description: '' }
//               ]
//             }
//           ]
//         }
//       });
//     }

//     /* ══════════════════════════════
//        PEDIR PERSONAS
//     ══════════════════════════════ */
//     if (state.step === 'pedirPersonas') {
//       let cantPersonas = null;

//       if (input.startsWith('pers_')) {
//         const val = input.replace('pers_', '');
//         if (!isNaN(parseInt(val))) cantPersonas = parseInt(val);
//         else if (val === 'ns') cantPersonas = null;    // no sabe
//         else if (val === 'mas') {
//           await ctxFn.state.update({ step: 'pedirPersonasManual' });
//           return ctxFn.flowDynamic([{ body: '✏️ Escribí cuántas personas son:' }]);
//         }
//       } else {
//         const num = parseInt(ctx.body);
//         if (!isNaN(num) && num > 0) cantPersonas = num;
//       }

//       await ctxFn.state.update({ step: 'mostrarTours', cantPersonas });
//       return await buscarYMostrarTours(ctxFn, telefono, state);
//     }

//     /* ══════════════════════════════
//        PERSONAS MANUAL
//     ══════════════════════════════ */
//     if (state.step === 'pedirPersonasManual') {
//       const num = parseInt(ctx.body);
//       const cantPersonas = !isNaN(num) && num > 0 ? num : null;
//       await ctxFn.state.update({ step: 'mostrarTours', cantPersonas });
//       return await buscarYMostrarTours(ctxFn, telefono, {
//         ...state,
//         cantPersonas
//       });
//     }

//     /* ══════════════════════════════
//        VER TOUR (detalle)
//     ══════════════════════════════ */
//     if (state.step === 'verTour' || state.step === 'mostrarTours') {
//       if (input === 'volver') {
//         if (state.origen === 'catalogo') {
//           await ctxFn.state.update({ step: 'menuPrincipal' });
//           return enviarMenuPrincipal(ctxFn, telefono);
//         }
//         await ctxFn.state.update({ step: 'menuPrincipal' });
//         return enviarMenuPrincipal(ctxFn, telefono);
//       }

//       const tours = state.tours || [];
//       let tourIndex = -1;

//       if (input.startsWith('tour_')) {
//         tourIndex = parseInt(input.replace('tour_', ''));
//       }

//       if (tourIndex >= 0 && tourIndex < tours.length) {
//         const tour = tours[tourIndex];

//         // Mostrar detalle del tour
//         const precioGrupal  = tour.precio?.grupal  ? `$${tour.precio.grupal.toLocaleString()}  por persona` : null;
//         const precioPrivado = tour.precio?.privado ? `$${tour.precio.privado.toLocaleString()} por grupo`  : null;

//         let detalleTexto =
//           `🗺️ *${tour.nombre}*\n\n` +
//           `${tour.descripcion}\n\n` +
//           `⏱️ *Duración:* ${DURACION_LABEL[tour.duracion] || tour.duracion}\n` +
//           `👥 *Modalidad:* ${MODALIDAD_LABEL[tour.modalidad] || tour.modalidad}\n`;

//         if (tour.lugares?.length) {
//           detalleTexto += `\n📍 *Lugares:* ${tour.lugares.join(' • ')}\n`;
//         }
//         if (tour.incluye?.length) {
//           detalleTexto += `\n✅ *Incluye:*\n${tour.incluye.map(i => `  • ${i}`).join('\n')}\n`;
//         }

//         detalleTexto += '\n💰 *Precio:*\n';
//         if (precioGrupal)  detalleTexto += `  • Grupal: ${precioGrupal}\n`;
//         if (precioPrivado) detalleTexto += `  • Privado: ${precioPrivado}\n`;

//         await ctxFn.flowDynamic([{ body: detalleTexto }]);
//         await ctxFn.state.update({ step: 'intencionReserva', tourSeleccionado: tour });

//         return ctxFn.provider.sendList(telefono, {
//           header: { type: 'text', text: `🌟 ${tour.nombre.substring(0, 24)}` },
//           body: { text: '¿Qué querés hacer?' },
//           footer: { text: 'Seleccioná una opción' },
//           action: {
//             button: 'Ver opciones',
//             sections: [{
//               title: 'Opciones',
//               rows: [
//                 { id: 'reservar',         title: '🗓️ Quiero reservar',      description: 'Iniciar solicitud' },
//                 { id: 'mas_info',         title: '💬 Quiero más información', description: 'Hablar con asesor' },
//                 { id: 'ver_otros_tours',  title: '🔄 Ver otros tours',        description: '' },
//                 { id: 'volver_menu',      title: '⬅️ Volver al menú',         description: '' }
//               ]
//             }]
//           }
//         });
//       }

//       // Input no reconocido
//       await ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí un tour de la lista.' }]);
//       return enviarTours(ctxFn, telefono, tours);
//     }

//     /* ══════════════════════════════
//        INTENCIÓN DE RESERVA
//     ══════════════════════════════ */
//     if (state.step === 'intencionReserva') {

//       if (input === 'reservar') {
//         // Si ya tenemos el nombre del user, ir directamente a pedir email
//         if (state.nombre) {
//           await ctxFn.state.update({ step: 'pedirEmail' });
//           return ctxFn.flowDynamic([{
//             body:
//               `🗓️ *¡Genial, ${state.nombre}!*\n\n` +
//               `Vamos a procesar tu solicitud para:\n` +
//               `*${state.tourSeleccionado?.nombre}*\n\n` +
//               `📧 ¿Cuál es tu email para enviarte la confirmación?\n` +
//               `_(Podés escribir "no tengo" si preferís omitirlo)_`
//           }]);
//         }
//         await ctxFn.state.update({ step: 'pedirNombreReserva' });
//         return ctxFn.flowDynamic([{
//           body: '🗓️ ¡Perfecto! Para gestionar tu reserva, ¿cuál es tu nombre completo?'
//         }]);
//       }

//       if (input === 'mas_info') {
//         // Crear consulta y notificar  const reserva = 
//         await Reserva.create({
//           nombre: state.nombre || 'Sin nombre',
//           telefono,
//           email: state.email || null,
//           tourId: state.tourSeleccionado?._id || null,
//           tourNombre: state.tourSeleccionado?.nombre || null,
//           tipoExperiencia: state.tipoExperiencia || null,
//           fechaViaje: state.fechaViaje || null,
//           cantPersonas: state.cantPersonas || null,
//           modalidad: state.modalidad || null,
//           duracion: state.duracion || null,
//           estado: 'consulta'    
//         });
//     //    await sendReservaEmail(reserva);
//         await ctxFn.state.clear();

//         return ctxFn.endFlow(
//           "💬 *¡Consulta registrada!*\n\n" +
//           "Un asesor de *Kahuak Turismo* se pondrá en contacto con vos a la brevedad para darte todos los detalles.\n\n" +
//           "📧 info@kahuak.com.ar\n" +
//           "🌐 www.kahuak.com.ar\n\n" +
//           "¡Gracias por elegirnos! 🙏"
//         );
//       }

//       if (input === 'ver_otros_tours') {
//         const tours = state.tours || await Tour.find({ activo: true }).lean();
//         await ctxFn.state.update({ step: 'verTour', tours, origen: 'otros' });
//         return enviarTours(ctxFn, telefono, tours, '🗺️ Otros tours');
//       }

//       if (input === 'volver_menu') {
//         await ctxFn.state.update({ step: 'menuPrincipal' });
//         return enviarMenuPrincipal(ctxFn, telefono);
//       }

//       return ctxFn.flowDynamic([{ body: '🤔 Por favor, elegí una opción.' }]);
//     }

//     /* ══════════════════════════════
//        NOMBRE PARA RESERVA
//     ══════════════════════════════ */
//     if (state.step === 'pedirNombreReserva') {
//       const nombre = ctx.body.trim();
//       let user = await User.findOne({ telefono });
//       if (!user) user = await User.create({ telefono, name: nombre });
//       else { user.name = nombre; await user.save(); }

//       await ctxFn.state.update({ step: 'pedirEmail', nombre });
//       return ctxFn.flowDynamic([{
//         body:
//           `📧 ¿Cuál es tu email, *${nombre}*?\n\n` +
//           `_(Podés escribir "no tengo" si preferís omitirlo)_`
//       }]);
//     }

//     /* ══════════════════════════════
//        EMAIL
//     ══════════════════════════════ */
//     if (state.step === 'pedirEmail') {
//       const emailInput = ctx.body.trim().toLowerCase();
//       const email = (emailInput === 'no tengo' || emailInput === 'no' || emailInput === '-')
//         ? null
//         : ctx.body.trim();

//       // Guardar email en user
//       if (email) {
//         const user = await User.findOne({ telefono });
//         if (user) { user.email = email; await user.save(); }
//       }

//       await ctxFn.state.update({ step: 'pedirFechaReserva', email });

//       // Si ya capturamos fecha antes (por el flujo guiado), usarla
//       if (state.fechaViaje) {
//         await ctxFn.state.update({ step: 'pedirCantReserva' });
//         return ctxFn.provider.sendList(telefono, {
//           header: { type: 'text', text: '👥 Confirmar personas' },
//           body: { text: `¿Seguís siendo ${state.cantPersonas ? state.cantPersonas + ' personas' : 'la misma cantidad'}?` },
//           footer: { text: 'Confirmá la cantidad' },
//           action: {
//             button: 'Ver opciones',
//             sections: [{
//               title: 'Cantidad',
//               rows: [
//                 { id: `pers_conf_${state.cantPersonas || 1}`, title: `✅ Sí, ${state.cantPersonas || 1} persona(s)`, description: '' },
//                 { id: 'pers_cambiar', title: '✏️ Cambiar cantidad', description: '' }
//               ]
//             }]
//           }
//         });
//       }

//       return ctxFn.flowDynamic([{
//         body:
//           "📅 *¿Para qué fecha querés la experiencia?*\n\n" +
//           "Escribí la fecha o un período aproximado:\n" +
//           "_Ej: \"20 de abril\", \"semana del 10 de mayo\"_"
//       }]);
//     }

//     /* ══════════════════════════════
//        FECHA RESERVA (si no vino del flujo guiado)
//     ══════════════════════════════ */
//     if (state.step === 'pedirFechaReserva') {
//       const fechaViaje = ctx.body.trim();
//       await ctxFn.state.update({ step: 'pedirCantReserva', fechaViaje });

//       return ctxFn.provider.sendList(telefono, {
//         header: { type: 'text', text: '👥 Cantidad de personas' },
//         body: { text: '¿Cuántas personas participarán?' },
//         footer: { text: 'Seleccioná una opción' },
//         action: {
//           button: 'Elegir cantidad',
//           sections: [
//             {
//               title: 'Cantidad',
//               rows: [
//                 { id: 'pers_1', title: '1️⃣ 1 persona',  description: '' },
//                 { id: 'pers_2', title: '2️⃣ 2 personas', description: '' },
//                 { id: 'pers_3', title: '3️⃣ 3 personas', description: '' },
//                 { id: 'pers_4', title: '4️⃣ 4 personas', description: '' },
//                 { id: 'pers_5', title: '5️⃣ 5 personas', description: '' }
//               ]
//             },
//             {
//               title: 'Más opciones',
//               rows: [
//                 { id: 'pers_mas', title: '➕ Más de 5',      description: '' },
//                 { id: 'pers_ns',  title: '🤷 No sé todavía', description: '' }
//               ]
//             }
//           ]
//         }
//       });
//     }

//     /* ══════════════════════════════
//        CANTIDAD PARA RESERVA
//     ══════════════════════════════ */
//     if (state.step === 'pedirCantReserva') {
//       let cantPersonas = state.cantPersonas;

//       if (input.startsWith('pers_conf_')) {
//         cantPersonas = parseInt(input.replace('pers_conf_', '')) || cantPersonas;
//       } else if (input === 'pers_cambiar') {
//         await ctxFn.state.update({ step: 'pedirCantReservaManual' });
//         return ctxFn.flowDynamic([{ body: '✏️ Escribí la cantidad de personas:' }]);
//       } else if (input.startsWith('pers_')) {
//         const val = input.replace('pers_', '');
//         if (!isNaN(parseInt(val))) cantPersonas = parseInt(val);
//         else if (val === 'mas') {
//           await ctxFn.state.update({ step: 'pedirCantReservaManual' });
//           return ctxFn.flowDynamic([{ body: '✏️ Escribí la cantidad de personas:' }]);
//         }
//       } else {
//         const num = parseInt(ctx.body);
//         if (!isNaN(num) && num > 0) cantPersonas = num;
//       }

//       await ctxFn.state.update({ step: 'pedirNotas', cantPersonas });
//       return ctxFn.flowDynamic([{
//         body:
//           "📝 *¿Alguna consulta o comentario adicional?*\n\n" +
//           "Por ejemplo: alergias, necesidades especiales, celebraciones...\n\n" +
//           "_(Podés escribir \"no\" si no tenés ninguna)_"
//       }]);
//     }

//     /* ══════════════════════════════
//        CANTIDAD MANUAL RESERVA
//     ══════════════════════════════ */
//     if (state.step === 'pedirCantReservaManual') {
//       const num = parseInt(ctx.body);
//       const cantPersonas = !isNaN(num) && num > 0 ? num : state.cantPersonas;
//       await ctxFn.state.update({ step: 'pedirNotas', cantPersonas });
//       return ctxFn.flowDynamic([{
//         body:
//           "📝 *¿Algún comentario adicional?*\n\n" +
//           "_(Escribí \"no\" si no tenés ninguno)_"
//       }]);
//     }

//     /* ══════════════════════════════
//        NOTAS / COMENTARIOS
//     ══════════════════════════════ */
//     if (state.step === 'pedirNotas') {
//       const notasInput = ctx.body.trim().toLowerCase();
//       const notas = (notasInput === 'no' || notasInput === '-' || notasInput === 'ninguna')
//         ? null
//         : ctx.body.trim();

//       // ── CREAR RESERVA EN BD ──
//       const reserva = await Reserva.create({
//         nombre: state.nombre,
//         telefono,
//         email: state.email || null,
//         tourId: state.tourSeleccionado?._id || null,
//         tourNombre: state.tourSeleccionado?.nombre || null,
//         tipoExperiencia: state.tipoExperiencia || null,
//         fechaViaje: state.fechaViaje || null,
//         cantPersonas: state.cantPersonas || null,
//         modalidad: state.modalidad || null,
//         duracion: state.duracion || null,
//         notas,
//         estado: 'reserva_solicitada'
//       });

//     //  await sendReservaEmail(reserva);
//       await ctxFn.state.clear();

//       return ctxFn.endFlow(
//         "🎉 *¡Solicitud de reserva enviada!*\n\n" +
//         `Tour: *${reserva.tourNombre || 'Consulta general'}*\n` +
//         `📅 Fecha: ${reserva.fechaViaje || 'A coordinar'}\n` +
//         `👥 Personas: ${reserva.cantPersonas || 'A confirmar'}\n\n` +
//         "Nuestro equipo revisará tu solicitud y te contactará a la brevedad para confirmar disponibilidad y coordinar el pago.\n\n" +
//         "📧 info@kahuak.com.ar\n" +
//         "🌐 www.kahuak.com.ar\n\n" +
//         "¡Gracias por elegirnos! ✈️🌄"
//       );
//     }

//     /* ══════════════════════════════
//        FALLBACK GLOBAL
//     ══════════════════════════════ */
//     console.log('⚠️ FALLBACK GLOBAL. Step:', state.step, '| Input:', input);
//     await ctxFn.state.update({ step: 'menuPrincipal' });
//     return enviarMenuPrincipal(ctxFn, telefono, '🤔 No entendí eso. ¿En qué te puedo ayudar?');
//   });

// /* =========================
//    FUNCIÓN AUXILIAR — BUSCAR TOURS
// ========================= */
// async function buscarYMostrarTours(ctxFn, telefono, state) {
//   const filtro = { activo: true };

//   if (state.tipoExperiencia && state.tipoExperiencia !== 'todas') {
//     filtro.categoria = state.tipoExperiencia;
//   }
//   if (state.duracion) {
//     filtro.duracion = state.duracion;
//   }
//   if (state.modalidad) {
//     filtro.$or = [{ modalidad: state.modalidad }, { modalidad: 'ambos' }];
//   }

//   const tours = await Tour.find(filtro).lean();

//   if (!tours.length) {
//     await ctxFn.flowDynamic([{
//       body:
//         "😕 No encontramos tours que coincidan exactamente con tus preferencias.\n\n" +
//         "¡Pero no te preocupes! Un asesor puede ayudarte a armar una experiencia personalizada."
//     }]);
//     await ctxFn.state.update({ step: 'menuPrincipal' });
//     return enviarMenuPrincipal(ctxFn, telefono, '¿Qué querés hacer?');
//   }

//   await ctxFn.flowDynamic([{
//     body: `🔍 Encontramos *${tours.length} tour(s)* que se ajustan a lo que buscás:`
//   }]);

//   await ctxFn.state.update({ step: 'mostrarTours', tours });
//   return enviarTours(ctxFn, telefono, tours, '🗺️ Tours recomendados para vos');
// }

// export default welcomeFlow;












 