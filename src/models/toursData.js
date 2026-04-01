
export const TOURS_DATA = [
  {
    nombre: 'Rafting Los Árboles',
    categoria: 'aventura',
    descripcion: 'Navegación de una hora y media en el Río Mendoza. Base en Potrerillos con restaurante, duchas y camarines. Actividad emocionante rodeada de paisajes y el Dique Potrerillos.',
    duracion: 'medio_dia',
    modalidad: 'ambos',
    diasDisponibles: 'Lunes a domingo',
    horario: '09:00 am',
    minPersonas: 2,
    maxPersonas: 6,
    precio: { grupal: 87000, privado: null },
    incluye: [
      'Navegación 1.5 hs en el Río Mendoza',
      'Base en Potrerillos con restaurante',
      'Duchas y camarines',
      'Equipo de seguridad completo'
    ],
    lugares: ['Río Mendoza', 'Potrerillos', 'Dique Potrerillos'],
    activo: true
  },
  {
    nombre: 'Trekking Cerro Arenales',
    categoria: 'aventura',
    descripcion: 'Caminata de 5 horas en el Cerro Arenales en Vallecitos. Incluye box lunch de marcha. Cumbre a 3400 msnm con vistas a todo el Cordón del Plata.',
    duracion: 'dia_completo',
    modalidad: 'ambos',
    diasDisponibles: 'Martes y viernes',
    horario: '07:30 am',
    minPersonas: 2,
    maxPersonas: 6,
    precio: { grupal: 275000, privado: null },
    incluye: [
      'Guía de montaña certificado',
      'Box lunch de marcha',
      'Caminata de 5 horas',
      'Vistas al Cordón del Plata'
    ],
    lugares: ['Vallecitos', 'Cerro Arenales', 'Cordón del Plata'],
    activo: true
  },
  {
    nombre: 'Trekking Aconcagua — Promo',
    categoria: 'montaña',
    descripcion: 'Trekking de 6 horas a 3400 msnm hasta la base Confluencia. Incluye box lunch de marcha. Vistas a la cumbre del Cerro Aconcagua.',
    duracion: 'dia_completo',
    modalidad: 'ambos',
    diasDisponibles: 'Martes y viernes',
    horario: '07:30 am',
    minPersonas: 2,
    maxPersonas: 4,
    precio: { grupal: 235000, privado: null },
    incluye: [
      'Guía de montaña certificado',
      'Box lunch de marcha',
      'Trekking 6 hs a 3400 msnm',
      'Vistas a la cumbre del Aconcagua'
    ],
    lugares: ['Confluencia', 'Base Aconcagua', 'Horcones'],
    activo: true
  },
  {
    nombre: 'Experiencia Aconcagua',
    categoria: 'montaña',
    descripcion: 'Excursión completa para conocer el cerro más alto de América. Recorrido hasta el primer campamento base con vistas únicas.',
    duracion: 'dia_completo',
    modalidad: 'ambos',
    diasDisponibles: 'Martes y viernes',
    horario: '07:30 am',
    minPersonas: 2,
    maxPersonas: 6,
    precio: { grupal: 195000, privado: 420000 },
    incluye: [
      'Transporte desde Mendoza',
      'Guía bilingüe certificado',
      'Box lunch',
      'Ingreso al Parque Provincial'
    ],
    lugares: ['Horcones', 'Confluencia', 'Plaza Francia'],
    activo: true
  },
  {
    nombre: 'Vinos y Sabores de Maipú',
    categoria: 'vino',
    descripcion: 'Recorrido por bodegas boutique de Maipú con degustación de vinos y aceite de oliva. Una experiencia sensorial única en el corazón de la vid mendocina.',
    duracion: 'medio_dia',
    modalidad: 'ambos',
    diasDisponibles: 'Lunes a sábado',
    horario: '09:30 am',
    minPersonas: 2,
    maxPersonas: 8,
    precio: { grupal: 95000, privado: 220000 },
    incluye: [
      'Transporte desde Mendoza',
      'Visita a 2 bodegas boutique',
      'Degustación de vinos premium',
      'Degustación de aceite de oliva',
      'Guía especializado'
    ],
    lugares: ['Maipú', 'Bodegas boutique', 'Olivares'],
    activo: true
  },
  {
    nombre: 'Mendoza Vino y Oliva',
    categoria: 'vino',
    descripcion: 'Tour premium que combina bodega de primer nivel con finca olivícola. Maridaje y degustación guiada por sommelier certificado.',
    duracion: 'dia_completo',
    modalidad: 'ambos',
    diasDisponibles: 'Lunes a viernes',
    horario: '09:00 am',
    minPersonas: 2,
    maxPersonas: 10,
    precio: { grupal: 130000, privado: 290000 },
    incluye: [
      'Transporte',
      'Sommelier certificado',
      'Degustación en bodega premium',
      'Visita a finca olivícola',
      'Almuerzo con maridaje'
    ],
    lugares: ['Luján de Cuyo', 'Bodega premium', 'Finca olivícola'],
    activo: true
  },
  {
    nombre: 'City Tour Mendoza',
    categoria: 'city_tour',
    descripcion: 'Recorrido por los puntos más emblemáticos de la ciudad: parques, museos, peatonal y miradores.',
    duracion: 'medio_dia',
    modalidad: 'ambos',
    diasDisponibles: 'Todos los días',
    horario: '09:00 am',
    minPersonas: 1,
    maxPersonas: 8,
    precio: { grupal: 55000, privado: 130000 },
    incluye: [
      'Transporte',
      'Guía local',
      'Parque Gral. San Martín',
      'Peatonal Sarmiento',
      'Mercado artesanal'
    ],
    lugares: ['Parque Gral. San Martín', 'Peatonal Sarmiento', 'Mercado Central', 'Área Fundacional'],
    activo: true
  },
  {
    nombre: 'Alta Montaña — Ruta 7',
    categoria: 'montaña',
    descripcion: 'Recorrido por la mítica Ruta 7 hasta la frontera con Chile. Paisajes de alta montaña, nieve y el Cristo Redentor.',
    duracion: 'dia_completo',
    modalidad: 'ambos',
    diasDisponibles: 'Lunes a domingo',
    horario: '08:00 am',
    minPersonas: 2,
    maxPersonas: 8,
    precio: { grupal: 135000, privado: 295000 },
    incluye: [
      'Transporte 4x4',
      'Guía bilingüe',
      'Paradas fotográficas',
      'Snack de montaña'
    ],
    lugares: ['Uspallata', 'Puente del Inca', 'Las Cuevas', 'Cristo Redentor'],
    activo: true
  }
];
