// models/reserva.js
import mongoose from 'mongoose';

const ReservaSchema = new mongoose.Schema({
  // Datos del contacto
  nombre:    { type: String, required: true },
  telefono:  { type: String, required: true, index: true },
  email:     { type: String, default: null },

  // Tour elegido
  tourId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Tour', default: null },
  tourNombre:{ type: String, default: null },

  // Contexto de la consulta
  fechaViaje:       { type: String, default: null },   // texto libre "15 de marzo"
  cantPersonas:     { type: Number, default: null },
  tipoExperiencia:  { type: String, default: null },   // categoria elegida
  duracion:         { type: String, default: null },   // medio_dia / dia_completo
  modalidad:        { type: String, default: null },   // privado / grupal
  notas:            { type: String, default: null },   // comentarios extra

  // Estado
  estado: {
    type: String,
    enum: ['consulta', 'reserva_solicitada', 'confirmada', 'cancelada'],
    default: 'consulta'
  }
}, { timestamps: true });

export default mongoose.model('Reserva', ReservaSchema, 'reservas');