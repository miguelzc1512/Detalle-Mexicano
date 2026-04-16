import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions, db } from '@/firebase/firebase';
import { ArrowLeft, Plus, Trash2, Send, Loader2, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';

export default function ManualEmailPage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Lista de productos para el selector
    const [availableProducts, setAvailableProducts] = useState<any[]>([]);

    // Cargar productos al montar
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const snap = await getDocs(collection(db, "productos"));
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                // Ordenar alfabéticamente
                data.sort((a: any, b: any) => a.nombre.localeCompare(b.nombre));
                setAvailableProducts(data);
            } catch (e) {
                console.error("Error cargando productos", e);
            }
        };
        fetchProducts();
    }, []);

    const [formData, setFormData] = useState({
        email: '',
        orderNumber: '',
        customerName: '',
        subtotal: 0,
        shipping: 0,
        discountAmount: 0,
        total: 0,
        address: '',
        deliveryDate: '',
        dedicatoria: ''
    });

    const [items, setItems] = useState<{ id?: string; nombre: string; cantidad: number; precio: number; imagen?: string }[]>([
        { nombre: '', cantidad: 1, precio: 0 }
    ]);

    const handleAddItem = () => {
        setItems([...items, { nombre: '', cantidad: 1, precio: 0 }]);
    };

    const handleRemoveItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };

    const handleItemChange = (index: number, field: string, value: any) => {
        const newItems = [...items];
        const item = newItems[index] as any;
        item[field] = value;

        // Si cambiamos el producto desde el select
        if (field === 'productId') {
            const selectedProd = availableProducts.find(p => p.id === value);
            if (selectedProd) {
                item.nombre = selectedProd.nombre;
                item.precio = selectedProd.precio || 0;
                item.imagen = selectedProd.imagen || (selectedProd.imagenes && selectedProd.imagenes.length > 0 ? selectedProd.imagenes[0] : null) || (selectedProd.imagenes360 && selectedProd.imagenes360.length > 0 ? selectedProd.imagenes360[0] : "");
                item.id = selectedProd.id;
            } else {
                // Caso "Otro" o custom
                item.nombre = '';
                item.precio = 0;
                item.imagen = '';
                item.id = '';
            }
        }

        setItems(newItems);

        // Auto-calc totals
        const newSub = newItems.reduce((acc, i) => acc + (Number(i.precio) * Number(i.cantidad)), 0);
        setFormData(prev => ({ ...prev, subtotal: newSub, total: newSub + prev.shipping - prev.discountAmount }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setSuccess(null);

        try {
            const sendEmail = httpsCallable(functions, 'sendManualEmail');
            const response = await sendEmail({
                email: formData.email,
                orderId: formData.orderNumber,
                customData: {
                    ...formData,
                    items: items,
                    recipient: formData.customerName
                }
            });

            const resData = response.data as any;
            if (resData.success) {
                setSuccess("Correo enviado correctamente!");
            } else {
                setError(resData.error || "Error desconocido");
            }
        } catch (err: any) {
            console.error(err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 mb-6 hover:text-gray-900">
                <ArrowLeft size={20} /> Volver
            </button>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
                <h1 className="text-2xl font-bold mb-6 text-[#181113]">📧 Reenviar Correo Manualmente</h1>

                {success && (
                    <div className="bg-green-50 text-green-700 p-4 rounded-xl mb-6 flex items-center gap-2">
                        <CheckCircle2 /> {success}
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 text-red-700 p-4 rounded-xl mb-6">
                        Error: {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Email Cliente</label>
                            <input required type="email" className="w-full border rounded-lg p-2"
                                value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Nombre Cliente</label>
                            <input required type="text" className="w-full border rounded-lg p-2"
                                value={formData.customerName} onChange={e => setFormData({ ...formData, customerName: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Orden # (visible en asunto)</label>
                            <input required type="text" className="w-full border rounded-lg p-2"
                                value={formData.orderNumber} onChange={e => setFormData({ ...formData, orderNumber: e.target.value })} />
                        </div>
                    </div>

                    <div className="border-t pt-4">
                        <h3 className="font-bold mb-4">Productos</h3>
                        {items.map((item, idx) => (
                            <div key={idx} className="flex flex-col md:flex-row gap-2 mb-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
                                <div className="flex-1">
                                    <label className="text-xs font-bold text-gray-500">Seleccionar Producto</label>
                                    <select
                                        className="w-full border rounded p-1 mb-2"
                                        onChange={e => handleItemChange(idx, 'productId', e.target.value)}
                                    >
                                        <option value="">-- Seleccionar --</option>
                                        {availableProducts.map(p => (
                                            <option key={p.id} value={p.id}>{p.nombre} - ${p.precio}</option>
                                        ))}
                                        <option value="custom">-- Otro / Manual --</option>
                                    </select>

                                    <label className="text-xs font-bold text-gray-500">Nombre (Editable)</label>
                                    <input type="text" className="w-full border rounded p-1" value={item.nombre}
                                        onChange={e => handleItemChange(idx, 'nombre', e.target.value)} />
                                </div>

                                <div className="flex gap-2 items-end">
                                    <div className="w-20">
                                        <label className="text-xs font-bold text-gray-500">Cant.</label>
                                        <input type="number" className="w-full border rounded p-1" value={item.cantidad}
                                            onChange={e => handleItemChange(idx, 'cantidad', Number(e.target.value))} />
                                    </div>
                                    <div className="w-24">
                                        <label className="text-xs font-bold text-gray-500">Precio</label>
                                        <input type="number" className="w-full border rounded p-1" value={item.precio}
                                            onChange={e => handleItemChange(idx, 'precio', Number(e.target.value))} />
                                    </div>
                                    <button type="button" onClick={() => handleRemoveItem(idx)} className="p-2 text-red-500 hover:bg-red-50 rounded h-10 w-10 flex items-center justify-center">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        ))}
                        <button type="button" onClick={handleAddItem} className="mt-2 flex items-center gap-2 text-[#9acbee] font-bold text-sm hover:underline">
                            <Plus size={16} /> Agregar Otro Producto
                        </button>
                    </div>

                    <div className="border-t pt-4">
                        <h3 className="font-bold mb-4">Detalles de Entrega (Para el Recibo)</h3>
                        <div className="grid md:grid-cols-2 gap-4">
                            <div className="md:col-span-2">
                                <label className="block text-sm font-bold text-gray-700 mb-1">Dirección de Entrega</label>
                                <textarea className="w-full border rounded-lg p-2" rows={2}
                                    value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Calle, Número, Colonia, Municipio..." />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Fecha de Entrega</label>
                                <input type="text" className="w-full border rounded-lg p-2"
                                    value={formData.deliveryDate} onChange={e => setFormData({ ...formData, deliveryDate: e.target.value })}
                                    placeholder="Ej. Sábado 21 de Febrero, 2026" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Mensaje / Dedicatoria</label>
                                <textarea className="w-full border rounded-lg p-2" rows={1}
                                    value={formData.dedicatoria} onChange={e => setFormData({ ...formData, dedicatoria: e.target.value })}
                                    placeholder="Mensaje para la tarjeta..." />
                            </div>
                        </div>
                    </div>

                    <div className="border-t pt-4 bg-gray-50 p-4 rounded-xl">
                        <h3 className="font-bold mb-4">Totales (Calculados Auto)</h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500">Subtotal</label>
                                <input type="number" className="w-full border rounded p-1" value={formData.subtotal}
                                    onChange={e => setFormData({ ...formData, subtotal: Number(e.target.value) })} />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500">Envío</label>
                                <input type="number" className="w-full border rounded p-1" value={formData.shipping}
                                    onChange={e => {
                                        const val = Number(e.target.value);
                                        setFormData(prev => ({ ...prev, shipping: val, total: prev.subtotal + val - prev.discountAmount }));
                                    }} />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500">Descuento</label>
                                <input type="number" className="w-full border rounded p-1" value={formData.discountAmount}
                                    onChange={e => {
                                        const val = Number(e.target.value);
                                        setFormData(prev => ({ ...prev, discountAmount: val, total: prev.subtotal + prev.shipping - val }));
                                    }} />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 text-emerald-600">TOTAL FINAL</label>
                                <input type="number" className="w-full border rounded p-1 font-bold text-lg" value={formData.total}
                                    onChange={e => setFormData({ ...formData, total: Number(e.target.value) })} />
                            </div>
                        </div>
                    </div>

                    <button disabled={loading} type="submit" className="w-full bg-[#181113] text-white font-bold py-4 rounded-xl hover:bg-gray-900 transition-colors flex items-center justify-center gap-2">
                        {loading ? <Loader2 className="animate-spin" /> : <><Send size={20} /> ENVIAR CORREO AHORA</>}
                    </button>
                </form>
            </div>
        </div>
    );
}
