import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { supabase } from './supabase';
import { ALBUM_LISTS } from './albumLists';
import { ArrowLeft, Camera, Plus, Trash2, Music2, Calendar, Package, Disc3, X, Save, Image as ImageIcon, ArrowRightLeft } from 'lucide-react';

function safeFileName(name) {
    return name.replace(/[^\w.-]+/g, '_');
}

async function uploadImage(file, prefix) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Usuário não autenticado');
    const path = `${user.id}/${prefix}_${Date.now()}_${safeFileName(file.name)}`;
    const { error } = await supabase.storage.from('cards').upload(path, file);
    if (error) throw error;
    return supabase.storage.from('cards').getPublicUrl(path).data.publicUrl;
}

const EMPTY_FORM = { name: '', member_id: '', album_id: '' };
const inputClass = 'w-full bg-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 ring-pink-500';
const labelClass = 'block font-semibold text-gray-400 uppercase text-[10px] mb-1';

export default function AlbumDetailPage() {
    const { albumId } = useParams();
    const navigate = useNavigate();
    const [album, setAlbum] = useState(null);
    const [versions, setVersions] = useState([]);
    const [members, setMembers] = useState([]);
    const [groupAlbums, setGroupAlbums] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    // Modais
    const [isAdding, setIsAdding] = useState(false);
    const [newFile, setNewFile] = useState(null);
    const [editingVersion, setEditingVersion] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);

    const load = useCallback(async () => {
        setLoading(true);
        const { data: albumData, error } = await supabase
            .from('albums')
            .select('*, groups(name)')
            .eq('id', albumId)
            .maybeSingle();
        if (error) console.error(error);
        setAlbum(albumData);

        if (albumData) {
            const { data: versionData } = await supabase
                .from('album_versions')
                .select('*, members(name)')
                .eq('album_id', albumId)
                .order('id');
            setVersions(versionData || []);

            if (albumData.group_id) {
                const { data: memberData } = await supabase
                    .from('members')
                    .select('id, name')
                    .eq('group_id', albumData.group_id)
                    .order('name');
                setMembers(memberData || []);
            } else {
                setMembers([]);
            }

            let albumsQuery = supabase.from('albums').select('id, name').eq('status', albumData.status).order('name');
            albumsQuery = albumData.group_id
                ? albumsQuery.eq('group_id', albumData.group_id)
                : albumsQuery.is('group_id', null);
            const { data: albumsData } = await albumsQuery;
            setGroupAlbums(albumsData || []);
        }
        setLoading(false);
    }, [albumId]);

    useEffect(() => {
        load();
    }, [load]);

    function updateVersionState(updated) {
        setVersions(prev => prev.map(v => v.id === updated.id ? { ...v, ...updated } : v));
        setEditingVersion(prev => prev && prev.id === updated.id ? { ...prev, ...updated } : prev);
    }

    async function handleCoverChange(e) {
        const file = e.target.files[0];
        if (!file) return;
        setBusy(true);
        try {
            const url = await uploadImage(file, 'album_cover');
            const { error } = await supabase.from('albums').update({ cover_url: url }).eq('id', album.id);
            if (error) throw error;
            setAlbum({ ...album, cover_url: url });
        } catch (err) {
            alert('Erro ao enviar capa: ' + err.message);
        } finally {
            setBusy(false);
        }
    }

    function openAdd() {
        setForm({ ...EMPTY_FORM, album_id: String(album.id) });
        setNewFile(null);
        setIsAdding(true);
    }

    function openEdit(version) {
        setEditingVersion(version);
        setForm({
            name: version.name || '',
            member_id: version.member_id != null ? String(version.member_id) : '',
            album_id: String(version.album_id)
        });
    }

    async function handleAddVersion() {
        if (!form.name.trim()) return alert('Informe o nome da versão.');
        setBusy(true);
        try {
            const image_url = newFile ? await uploadImage(newFile, 'album_version') : null;
            const { data, error } = await supabase
                .from('album_versions')
                .insert([{
                    album_id: album.id,
                    name: form.name.trim(),
                    member_id: form.member_id || null,
                    image_url
                }])
                .select('*, members(name)')
                .single();
            if (error) throw error;
            setVersions([...versions, data]);
            setIsAdding(false);
        } catch (err) {
            alert('Erro ao adicionar versão: ' + err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleMainImage(e, version) {
        const file = e.target.files[0];
        if (!file) return;
        setBusy(true);
        try {
            const url = await uploadImage(file, 'album_version');
            const { error } = await supabase.from('album_versions').update({ image_url: url }).eq('id', version.id);
            if (error) throw error;
            updateVersionState({ id: version.id, image_url: url });
        } catch (err) {
            alert('Erro ao enviar imagem: ' + err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleExtraPhoto(e) {
        const file = e.target.files[0];
        if (!file || !editingVersion) return;
        setBusy(true);
        try {
            const url = await uploadImage(file, 'album_extra');
            const extra_images = [...(editingVersion.extra_images || []), url];
            const { error } = await supabase.from('album_versions').update({ extra_images }).eq('id', editingVersion.id);
            if (error) throw error;
            updateVersionState({ id: editingVersion.id, extra_images });
        } catch (err) {
            alert('Erro ao enviar foto extra: ' + err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleSave() {
        if (!form.name.trim()) return alert('Informe o nome da versão.');
        setBusy(true);
        try {
            const changes = {
                name: form.name.trim(),
                member_id: form.member_id || null,
                album_id: Number(form.album_id)
            };
            const { error } = await supabase.from('album_versions').update(changes).eq('id', editingVersion.id);
            if (error) throw error;

            if (changes.album_id !== album.id) {
                // Versão foi movida para outro álbum.
                setVersions(prev => prev.filter(v => v.id !== editingVersion.id));
            } else {
                const memberName = members.find(m => String(m.id) === form.member_id)?.name;
                updateVersionState({ id: editingVersion.id, ...changes, members: memberName ? { name: memberName } : null });
            }
            setEditingVersion(null);
        } catch (err) {
            alert('Erro ao salvar alterações: ' + err.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDeleteVersion(version) {
        if (!window.confirm(`Remover a versão "${version.name}"?`)) return;
        const { error } = await supabase.from('album_versions').delete().eq('id', version.id);
        if (error) return alert('Erro ao remover versão: ' + error.message);
        setVersions(versions.filter(v => v.id !== version.id));
        setEditingVersion(null);
    }

    async function handleDeleteAlbum() {
        if (!window.confirm(`Remover o álbum "${album.name}" e todas as versões dele?`)) return;
        const { error } = await supabase.from('albums').delete().eq('id', album.id);
        if (error) return alert('Erro ao remover álbum: ' + error.message);
        navigate(ALBUM_LISTS[album.status].path);
    }

    async function handleMoveStatus() {
        const target = album.status === 'owned' ? 'wishlist' : 'owned';
        if (!window.confirm(`Mover "${album.name}" para ${ALBUM_LISTS[target].title}?`)) return;
        const { error } = await supabase.from('albums').update({ status: target }).eq('id', album.id);
        if (error) return alert('Erro ao mover álbum: ' + error.message);
        navigate(`${ALBUM_LISTS[target].path}/${album.id}`);
    }

    if (loading) return <div className="min-h-screen bg-[#141414] text-gray-400 p-10">Carregando...</div>;
    if (!album) {
        return (
            <div className="min-h-screen bg-[#141414] text-gray-300 p-10">
                <Link to="/album-wishlist" className="underline">Voltar</Link>
                <p className="mt-4">Álbum não encontrado.</p>
            </div>
        );
    }

    const list = ALBUM_LISTS[album.status] || ALBUM_LISTS.wishlist;
    const groupName = album.groups?.name;
    const releaseText = album.release_date
        ? new Date(album.release_date + 'T00:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
        : null;

    const fieldsBlock = (
        <div className="space-y-3">
            <div>
                <label className={labelClass}>Nome da versão / Descrição</label>
                <input
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    className={inputClass}
                    placeholder="Ex.: Big Wave Version A"
                />
            </div>
            {editingVersion && (
                <div>
                    <label className={labelClass}>Álbum</label>
                    <select
                        value={form.album_id}
                        onChange={e => setForm({ ...form, album_id: e.target.value })}
                        className={inputClass}
                    >
                        {groupAlbums.map(a => (
                            <option key={a.id} value={a.id} className="text-black">{a.name}</option>
                        ))}
                    </select>
                </div>
            )}
            <div>
                <label className={labelClass}>Membro</label>
                <select
                    value={form.member_id}
                    onChange={e => setForm({ ...form, member_id: e.target.value })}
                    className={inputClass}
                >
                    <option value="" className="text-black">{groupName ? `${groupName} (grupo todo)` : 'Nenhum'}</option>
                    {members.map(m => (
                        <option key={m.id} value={m.id} className="text-black">{m.name}</option>
                    ))}
                </select>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#141414] text-gray-100 font-sans pb-16">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6">
                <nav className="text-sm text-gray-400 flex items-center gap-2 mb-6">
                    <Link to={list.path} className="flex items-center gap-1 hover:text-white">
                        <ArrowLeft size={14} /> {list.title}
                    </Link>
                    {groupName && <><span>/</span><span>{groupName}</span></>}
                    <span>/</span>
                    <span className="text-white font-semibold">{album.name}</span>
                </nav>

                <div className="flex flex-col sm:flex-row gap-6 mb-10">
                    <label className="relative w-44 h-44 shrink-0 rounded-2xl overflow-hidden bg-white/5 border border-white/10 cursor-pointer group">
                        {album.cover_url ? (
                            <img src={album.cover_url} alt={album.name} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-600"><Disc3 size={40} /></div>
                        )}
                        <span className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold transition-opacity">
                            Trocar capa
                        </span>
                        <input type="file" accept="image/*" className="hidden" onChange={handleCoverChange} />
                    </label>

                    <div className="space-y-3">
                        <h1 className="text-3xl font-bold">
                            {album.name}{groupName ? ` · ${groupName}` : ''}
                        </h1>
                        <div className="flex flex-wrap gap-5 text-sm text-gray-300">
                            <span className="flex items-center gap-1.5"><Package size={16} /> {versions.length} versões</span>
                            {album.type && <span className="flex items-center gap-1.5"><Music2 size={16} className="text-pink-400" /> {album.type}</span>}
                            {releaseText && <span className="flex items-center gap-1.5"><Calendar size={16} className="text-pink-400" /> {releaseText}</span>}
                        </div>
                        <div className="flex flex-wrap gap-4">
                            <button onClick={handleMoveStatus} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-pink-300">
                                <ArrowRightLeft size={14} /> {album.status === 'owned' ? 'Mover para Wishlist' : 'Já tenho (mover para Meus Álbuns)'}
                            </button>
                            <button onClick={handleDeleteAlbum} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-400">
                                <Trash2 size={14} /> Remover álbum
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold flex items-center gap-2"><Package size={18} /> Versões</h2>
                    <button
                        onClick={openAdd}
                        className="flex items-center gap-1.5 bg-pink-500 hover:bg-pink-600 text-white px-4 py-2 rounded-full text-sm font-semibold"
                    >
                        <Plus size={16} /> Adicionar versão
                    </button>
                </div>

                {versions.length === 0 ? (
                    <p className="text-gray-500 text-sm py-10 text-center">Nenhuma versão cadastrada.</p>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {versions.map(v => (
                            <div key={v.id}>
                                {v.image_url ? (
                                    <button
                                        onClick={() => openEdit(v)}
                                        className="block w-full aspect-square rounded-lg overflow-hidden bg-white/5 border border-white/10 hover:border-pink-400 transition-colors"
                                    >
                                        <img src={v.image_url} alt={v.name} className="w-full h-full object-cover" />
                                    </button>
                                ) : (
                                    <label className="aspect-square rounded-lg bg-white/5 border border-dashed border-white/20 flex flex-col items-center justify-center text-gray-500 hover:text-pink-400 cursor-pointer">
                                        <Camera size={22} />
                                        <span className="text-[10px] mt-1">Add foto</span>
                                        <input type="file" accept="image/*" className="hidden" onChange={e => handleMainImage(e, v)} />
                                    </label>
                                )}
                                <button onClick={() => openEdit(v)} className="mt-1.5 w-full text-left">
                                    <p className="text-xs text-gray-300 truncate hover:text-white">{v.name}</p>
                                    {v.members?.name && <p className="text-[10px] text-gray-500 truncate">{v.members.name}</p>}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* MODAL NOVA VERSÃO */}
            {isAdding && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1f1f1f] border border-white/10 rounded-2xl w-full max-w-sm p-6 space-y-4 relative">
                        <button onClick={() => setIsAdding(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white">
                            <X size={20} />
                        </button>
                        <h3 className="text-lg font-bold">Nova versão</h3>
                        <p className="text-xs text-gray-400">Álbum: <span className="text-gray-200">{album.name}</span></p>
                        {fieldsBlock}
                        <div>
                            <label className={labelClass}>Foto (opcional)</label>
                            <input type="file" accept="image/*" onChange={e => setNewFile(e.target.files[0] || null)} className="text-xs" />
                        </div>
                        <button
                            onClick={handleAddVersion}
                            disabled={busy}
                            className="w-full bg-pink-500 hover:bg-pink-600 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5"
                        >
                            <Plus size={16} /> {busy ? 'Salvando...' : 'Adicionar versão'}
                        </button>
                    </div>
                </div>
            )}

            {/* MODAL DETALHES DA VERSÃO */}
            {editingVersion && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1f1f1f] border border-white/10 rounded-2xl w-full max-w-md p-6 space-y-4 relative max-h-[90vh] overflow-y-auto">
                        <button onClick={() => setEditingVersion(null)} className="absolute top-4 right-4 text-gray-400 hover:text-white">
                            <X size={20} />
                        </button>
                        <h3 className="text-lg font-bold">Detalhes da versão</h3>

                        {/* FOTO PRINCIPAL */}
                        <label className="w-full h-52 bg-white/5 rounded-xl overflow-hidden relative border border-white/10 flex items-center justify-center cursor-pointer group">
                            {editingVersion.image_url ? (
                                <img src={editingVersion.image_url} alt="" className="w-full h-full object-contain" />
                            ) : (
                                <Camera size={28} className="text-gray-500" />
                            )}
                            <span className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold transition-opacity">
                                Trocar foto
                            </span>
                            <input type="file" accept="image/*" className="hidden" onChange={e => handleMainImage(e, editingVersion)} />
                        </label>

                        {/* FOTOS EXTRAS */}
                        <div className="space-y-2 pt-2 border-t border-white/10">
                            <div className="flex justify-between items-center">
                                <span className="text-xs font-semibold text-gray-300 uppercase flex items-center gap-1">
                                    <ImageIcon size={14} className="text-pink-400" /> Fotos internas / extras
                                </span>
                                <label className="text-[10px] font-semibold text-pink-300 bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg cursor-pointer">
                                    + Add foto extra
                                    <input type="file" accept="image/*" className="hidden" onChange={handleExtraPhoto} />
                                </label>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                                {editingVersion.extra_images?.length > 0 ? (
                                    editingVersion.extra_images.map((url, i) => (
                                        <a key={i} href={url} target="_blank" rel="noreferrer" className="aspect-square bg-white/5 rounded-lg overflow-hidden border border-white/10 hover:opacity-90">
                                            <img src={url} className="w-full h-full object-cover" alt="" />
                                        </a>
                                    ))
                                ) : (
                                    <div className="col-span-4 text-center py-4 text-xs text-gray-500 rounded-lg border border-dashed border-white/15">
                                        Nenhuma foto interna adicionada.
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 border-t border-white/10">{fieldsBlock}</div>

                        <div className="flex gap-2 pt-2">
                            <button
                                onClick={handleSave}
                                disabled={busy}
                                className="flex-1 bg-pink-500 hover:bg-pink-600 disabled:opacity-50 text-white py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5"
                            >
                                <Save size={16} /> Salvar alterações
                            </button>
                            <button
                                onClick={() => handleDeleteVersion(editingVersion)}
                                title="Remover versão"
                                className="bg-white/10 hover:bg-red-500/20 text-red-400 p-2.5 rounded-lg"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
