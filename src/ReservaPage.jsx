import React, { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { ArrowLeft, ExternalLink, X, Save } from 'lucide-react';

export default function ReservaPage() {
    const [reservas, setReservas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingItem, setEditingItem] = useState(null);

    const [editForm, setEditForm] = useState({
        status_pagamento: 'pendente',
        valor_item: '',
        payment_deadline: '',
        description: '',
        nome_ceg: ''
    });

    useEffect(() => { fetchReservas(); }, []);

    async function fetchReservas() {
        setLoading(true);
        try {
            const { data } = await supabase
                .from('collection')
                .select(`*, members(name, groups(name))`)
                .eq('status', 'reserva')
                .not('image_url', 'is', null)
                .order('nome_ceg', { ascending: true });
            const uniques = (data || [])
                .filter(item => item.status === 'reserva')
                .filter((item, i, self) => i === self.findIndex((t) => t.id === item.id));
            setReservas(uniques);
        } finally { setLoading(false); }
    }

    function handleEditClick(item) {
        setEditingItem(item);
        setEditForm({
            status_pagamento: item.status_pagamento || 'pendente',
            valor_item: item.valor_item || '',
            payment_deadline: item.payment_deadline || '',
            description: item.description || '',
            nome_ceg: item.nome_ceg || ''
        });
    }

    async function handleSave() {
        try {
            const dataToSave = {
                ...editForm,
                valor_item: editForm.valor_item === '' ? null : editForm.valor_item,
                payment_deadline: editForm.payment_deadline === '' ? null : editForm.payment_deadline,
            };

            const { error } = await supabase.from('collection').update(dataToSave).eq('id', editingItem.id);
            if (error) throw error;

            setReservas(reservas.map(item => item.id === editingItem.id ? { ...item, ...dataToSave } : item));
            setEditingItem(null);
        } catch (err) {
            console.error(err);
            alert(`Erro ao salvar: ${err.message || 'verifique o banco de dados'}`);
        }
    }

    return (
        <div className="min-h-screen bg-white font-sans text-gray-900">
            <div className="border-b bg-white sticky top-0 z-10 p-6 shadow-sm flex items-center gap-4">
                <a href="/"><ArrowLeft size={24} /></a>
                <h1 className="text-2xl font-bold">Reservas</h1>
            </div>

            <div className="max-w-7xl mx-auto p-6">
                <div className="overflow-x-auto border rounded-xl shadow-sm">
                    <table className="w-full text-left border-collapse table-fixed">
                        <thead className="bg-gray-50 border-b text-[10px] uppercase text-gray-500 font-bold">
                            <tr>
                                <th className="p-4 w-[34%]">Item</th>
                                <th className="p-4 w-[25%] text-center">Status Pagamentos</th>
                                <th className="p-4 w-[18%] text-center">Prazo de Pagamento</th>
                                <th className="p-4 w-[15%] text-right">Total Acumulado</th>
                                <th className="p-4 w-[8%] text-center">Ação</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {reservas.map((item, index) => {
                                const showHeader = index === 0 || item.nome_ceg !== reservas[index - 1].nome_ceg;
                                const total = (Number(item.valor_item) || 0) + (Number(item.taxa) || 0) + (Number(item.taxa2) || 0) + (Number(item.frete) || 0) + (Number(item.frete2) || 0);
                                const Badge = ({ status }) => (
                                    <div className="flex flex-col items-center">
                                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-black ${status === 'pago' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                            {status?.toUpperCase()}
                                        </span>
                                    </div>
                                );

                                return (
                                    <React.Fragment key={item.id}>
                                        {showHeader && (
                                            <tr className="bg-purple-50"><td colSpan="5" className="p-2 pl-4 text-[10px] font-black text-purple-600 uppercase tracking-widest">{item.nome_ceg || 'Sem Identificador'}</td></tr>
                                        )}
                                        <tr className="hover:bg-gray-50">
                                            <td className="p-4 flex items-center gap-3">
                                                <img src={item.image_url} className="w-10 h-14 object-cover rounded" alt="" />
                                                <span className="font-medium text-xs">{item.description}</span>
                                            </td>
                                            <td className="p-2"><div className="flex justify-center gap-2">
                                                <Badge status={item.status_pagamento} />

                                            </div></td>
                                            <td className="p-2 text-center text-xs font-semibold text-gray-600">
                                                {item.payment_deadline
                                                    ? new Date(`${item.payment_deadline}T00:00:00`).toLocaleDateString('pt-BR')
                                                    : 'Sem prazo'}
                                            </td>
                                            <td className="p-4 text-right font-black text-sm text-purple-700">R$ {total.toFixed(2)}</td>
                                            <td className="p-4 text-center"><button onClick={() => handleEditClick(item)} className="text-gray-400 hover:text-purple-600" aria-label="Editar reserva"><ExternalLink size={18} /></button></td>
                                        </tr>
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                    {!loading && reservas.length === 0 && <div className="text-center py-10 text-gray-400 text-sm">Nenhuma reserva encontrada.</div>}
                    {loading && <div className="text-center py-10 text-gray-400 text-sm">Carregando reservas...</div>}
                </div>
            </div>

            {editingItem && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center border-b pb-2">
                            <h2 className="font-bold">Editar Reserva</h2>
                            <button onClick={() => setEditingItem(null)} aria-label="Fechar"><X /></button>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2 bg-gray-50 p-2 rounded text-xs font-bold">Item & Reserva</div>
                            <input type="text" value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} className="border p-2 rounded text-sm" placeholder="Descrição" />
                            <input type="text" value={editForm.nome_ceg} onChange={e => setEditForm({ ...editForm, nome_ceg: e.target.value })} className="border p-2 rounded text-sm" placeholder="Nome da reserva" />
                            <div className="col-span-2 bg-purple-50 p-2 rounded text-xs font-bold text-purple-600">Pagamento Principal</div>
                            <input type="number" value={editForm.valor_item} onChange={e => setEditForm({ ...editForm, valor_item: e.target.value })} className="border p-2 rounded text-sm" placeholder="Valor Item" />
                            <select value={editForm.status_pagamento} onChange={e => setEditForm({ ...editForm, status_pagamento: e.target.value })} className="border p-2 rounded text-sm"><option value="pendente">Pendente</option><option value="pago">Pago</option></select>
                            <div className="col-span-2 bg-blue-50 p-2 rounded text-xs font-bold text-blue-600">Prazo de Pagamento</div>
                            <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-gray-500">
                                Data limite
                                <input
                                    type="date"
                                    value={editForm.payment_deadline}
                                    onChange={e => setEditForm({ ...editForm, payment_deadline: e.target.value })}
                                    className="border p-2 rounded text-sm text-gray-900"
                                />
                            </label>
                        </div>
                        <button onClick={handleSave} className="w-full bg-black text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-gray-800 transition-all mt-4"><Save size={18} /> Salvar Tudo</button>
                    </div>
                </div>
            )}
        </div>
    );
}
