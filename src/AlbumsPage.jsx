import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from './supabase';
import { ALBUM_LISTS } from './albumLists';
import { ArrowLeft, Plus, X, Disc3 } from 'lucide-react';

const EMPTY_FORM = { description: '', name: '', group_id: '', type: '', release_date: '' };

const inputClass = 'w-full bg-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 ring-pink-500';
const labelClass = 'block font-semibold text-gray-400 uppercase text-[10px] mb-1';

function safeFileName(name) {
    return name.replace(/[^\w.-]+/g, '_');
}

export default function AlbumsPage({ status = 'wishlist' }) {
    const list = ALBUM_LISTS[status];
    const [albums, setAlbums] = useState([]);
    const [groups, setGroups] = useState([]);
    const [selectedGroup, setSelectedGroup] = useState('');
    const [loading, setLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [form, setForm] = useState(EMPTY_FORM);
    const [coverFile, setCoverFile] = useState(null);
    const [versionFile, setVersionFile] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchGroups();
        fetchAlbums();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]);

    async function fetchGroups() {
        const { data } = await supabase
            .from('groups')
            .select('id, name, parent_id')
            .order('name');
        const all = data || [];
        // Esconde grupos-categoria (ex.: "Outros grupos"), que só contêm outros grupos.
        const parentIds = new Set(all.map(g => g.parent_id).filter(Boolean));
        const hidden = ['Geral', 'A Organizar', 'Outros grupos'];
        setGroups(all.filter(g => !hidden.includes(g.name) && !parentIds.has(g.id)));
    }

    async function fetchAlbums() {
        setLoading(true);
        const { data, error } = await supabase
            .from('albums')
            .select('*, groups(name), album_versions(count)')
            .eq('status', status)
            .order('created_at', { ascending: false });
        if (error) {
            console.error('Erro ao buscar álbuns:', error);
            alert('Erro ao buscar álbuns: ' + error.message);
        }
        setAlbums(data || []);
        setLoading(false);
    }

    async function handleCreate(e) {
        e.preventDefault();
        if (!form.name.trim()) return;
        setSaving(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('Usuário não autenticado');

            async function upload(file, prefix) {
                const path = `${user.id}/${prefix}_${Date.now()}_${safeFileName(file.name)}`;
                const { error: upErr } = await supabase.storage.from('cards').upload(path, file);
                if (upErr) throw upErr;
                return supabase.storage.from('cards').getPublicUrl(path).data.publicUrl;
            }

            const group_id = form.group_id ? Number(form.group_id) : null;
            const albumName = form.name.trim();

            // Se já existe um álbum com esse nome no grupo, a versão entra nele.
            let album = albums.find(a =>
                a.name.toLowerCase() === albumName.toLowerCase() && (a.group_id ?? null) === group_id
            );

            if (!album) {
                const cover_url = coverFile ? await upload(coverFile, 'album_cover') : null;
                const { data, error } = await supabase.from('albums').insert([{
                    name: albumName,
                    status,
                    group_id,
                    type: form.type.trim() || null,
                    release_date: form.release_date || null,
                    cover_url
                }]).select().single();
                if (error) throw error;
                album = data;
            }

            if (form.description.trim()) {
                const image_url = versionFile ? await upload(versionFile, 'album_version') : null;
                const { error } = await supabase.from('album_versions').insert([{
                    album_id: album.id,
                    name: form.description.trim(),
                    image_url
                }]);
                if (error) throw error;
            }

            setIsAdding(false);
            setForm(EMPTY_FORM);
            setCoverFile(null);
            setVersionFile(null);
            await fetchAlbums();
        } catch (err) {
            console.error(err);
            alert('Erro ao criar álbum: ' + err.message);
        } finally {
            setSaving(false);
        }
    }

    const visibleAlbums = albums.filter(a => !selectedGroup || String(a.group_id) === selectedGroup);
    const usedGroupIds = new Set(albums.map(a => String(a.group_id)));
    const filterGroups = groups.filter(g => usedGroupIds.has(String(g.id)));

    return (
        <div className="min-h-screen bg-[#141414] text-gray-100 font-sans pb-16">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <Link to="/" className="p-2 rounded-full hover:bg-white/10 text-gray-300">
                            <ArrowLeft size={20} />
                        </Link>
                        <h1 className="text-2xl font-bold">{list.title}</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setIsAdding(true)}
                            className="flex items-center gap-1.5 bg-pink-500 hover:bg-pink-600 text-white px-4 py-2 rounded-full text-sm font-semibold"
                        >
                            <Plus size={16} /> Adicionar
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4">
                    <button
                        onClick={() => setSelectedGroup('')}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${selectedGroup === '' ? 'bg-pink-500 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                    >
                        Todos
                    </button>
                    {filterGroups.map(g => (
                        <button
                            key={g.id}
                            onClick={() => setSelectedGroup(String(g.id))}
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${selectedGroup === String(g.id) ? 'bg-pink-500 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                        >
                            {g.name}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <p className="text-gray-400 py-20 text-center">Carregando álbuns...</p>
                ) : visibleAlbums.length === 0 ? (
                    <div className="text-gray-500 py-20 text-center flex flex-col items-center gap-2">
                        <Disc3 size={32} />
                        <span>Nenhum álbum cadastrado.</span>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {visibleAlbums.map(album => (
                            <Link key={album.id} to={`${list.path}/${album.id}`} className="group">
                                <div className="aspect-square rounded-xl overflow-hidden bg-white/5 border border-white/10 group-hover:border-pink-400 transition-colors">
                                    {album.cover_url ? (
                                        <img src={album.cover_url} alt={album.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-gray-600">
                                            <Disc3 size={36} />
                                        </div>
                                    )}
                                </div>
                                <p className="mt-2 text-sm font-semibold truncate">{album.name}</p>
                                <p className="text-xs text-gray-400 truncate">
                                    {album.groups?.name || 'Sem grupo'} · {album.album_versions?.[0]?.count ?? 0} versões
                                </p>
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {isAdding && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-30">
                    <form onSubmit={handleCreate} className="bg-[#1f1f1f] border border-white/10 rounded-2xl p-6 w-full max-w-md space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-bold">Novo item</h2>
                            <button type="button" onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-white">
                                <X size={20} />
                            </button>
                        </div>
                        <div>
                            <label className={labelClass}>Título do card / Descrição</label>
                            <input
                                
                                value={form.description}
                                onChange={e => setForm({ ...form, description: e.target.value })}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>Nome da era / Álbum</label>
                            <input
                                required
                                list="album-names"
                                
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                className={inputClass}
                            />
                            <datalist id="album-names">
                                {[...new Set(albums.map(a => a.name))].map(n => <option key={n} value={n} />)}
                            </datalist>
                        </div>
                        <div>
                            <label className={labelClass}>Grupo</label>
                            <select
                                value={form.group_id}
                                onChange={e => setForm({ ...form, group_id: e.target.value })}
                                className={inputClass} 
                            >
                                <option value="" className="text-black bg-gray-400">Selecione um grupo...</option>
                                {groups.map(g => (
                                    <option key={g.id} value={g.id} className="text-black bg-gray-400">{g.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelClass}>Foto do card (opcional)</label>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={e => setVersionFile(e.target.files[0] || null)}
                                className="text-xs"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={saving}
                            className="w-full bg-pink-500 hover:bg-pink-600 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5"
                        >
                            <Plus size={16} /> {saving ? 'Salvando...' : 'Adicionar'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
