import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, limit, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/firebase/firebase';
import { Trash2, Loader2, RefreshCw } from 'lucide-react';

export default function OrderToolsPage() {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const q = query(collection(db, "pedidos"), orderBy("createdAt", "desc"), limit(50));
            const snap = await getDocs(q);
            setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
            console.error("Error fetching orders", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const handleDelete = async (id: string, orderNumber: string) => {
        if (!window.confirm(`¿Estás seguro de ELIMINAR el pedido ${orderNumber} (${id})?\nEsta acción no se puede deshacer.`)) return;

        setDeletingId(id);
        try {
            await deleteDoc(doc(db, "pedidos", id));
            setOrders(prev => prev.filter(o => o.id !== id));
        } catch (e) {
            console.error("Error deleting order", e);
            alert("Error eliminando el pedido");
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-[#181113]">Gestor de Pedidos (Herramientas)</h1>
                <p className="text-gray-500">Utilidad para ver y eliminar pedidos directamente de la base de datos.</p>
            </div>

            <div className="flex justify-between items-center bg-gray-50 p-4 rounded-xl">
                <div>
                    <h3 className="font-bold text-lg text-[#181113]">Últimos Pedidos</h3>
                    <p className="text-xs text-gray-500">Mostrando los 50 más recientes de Firestore</p>
                </div>
                <button onClick={fetchOrders} className="p-2 bg-white border rounded-lg hover:bg-gray-100 text-gray-600">
                    <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
                </button>
            </div>

            <div className="overflow-x-auto bg-white rounded-xl border border-gray-100 shadow-sm">
                <table className="w-full text-sm text-left">
                    <thead className="bg-[#f4f0f1] text-[#181113]">
                        <tr>
                            <th className="p-3">Pedido #</th>
                            <th className="p-3">Fecha</th>
                            <th className="p-3">Cliente / Email</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Total</th>
                            <th className="p-3 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map(order => (
                            <tr key={order.id} className="border-b last:border-0 hover:bg-gray-50 transition-colors">
                                <td className="p-3 font-mono text-xs text-gray-500">
                                    <span className="font-bold text-[#181113] block text-sm">{order.orderNumber || order.id.slice(0, 6).toUpperCase()}</span>
                                    {order.id}
                                </td>
                                <td className="p-3 text-xs">
                                    {order.createdAt ? new Date(order.createdAt).toLocaleString() : 'N/A'}
                                </td>
                                <td className="p-3">
                                    <div className="font-bold text-[#181113]">{order.recipient || order.customerName || 'N/A'}</div>
                                    <div className="text-xs text-gray-500">{order.buyerEmail || order.email}</div>
                                </td>
                                <td className="p-3">
                                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${order.status === 'creado' ? 'bg-green-100 text-green-700' :
                                            order.status === 'capturando' ? 'bg-yellow-100 text-yellow-700' :
                                                'bg-gray-100 text-gray-600'
                                        }`}>
                                        {order.status || 'Desconocido'}
                                    </span>
                                </td>
                                <td className="p-3 font-bold">
                                    ${(order.total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="p-3 text-right">
                                    <button
                                        onClick={() => handleDelete(order.id, order.orderNumber)}
                                        disabled={deletingId === order.id}
                                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                                        title="Eliminar Pedido Definitivamente"
                                    >
                                        {deletingId === order.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {!loading && orders.length === 0 && (
                            <tr><td colSpan={6} className="p-8 text-center text-gray-400">No se encontraron pedidos de Firestore.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
