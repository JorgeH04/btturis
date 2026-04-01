// models/tour.js
import mongoose from 'mongoose';

const TourSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  categoria: {
    type: String,
    enum: ['vino', 'montaña', 'aventura', 'city_tour', 'naturaleza', 'cultural'],
    required: true
  },
  descripcion: { type: String, required: true },
  duracion: {
    type: String,
    enum: ['medio_dia', 'dia_completo'],
    required: true
  },
  modalidad: {
    type: String,
    enum: ['privado', 'grupal', 'ambos'],
    default: 'ambos'
  },
  precio: {
    grupal: { type: Number, default: null },
    privado: { type: Number, default: null }
  },
  incluye: [{ type: String }],         // e.g. "Transporte", "Guía bilingüe"
  lugares: [{ type: String }],         // e.g. "Bodega Trapiche", "Cordón del Plata"
  activo: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('Tour', TourSchema, 'tours');