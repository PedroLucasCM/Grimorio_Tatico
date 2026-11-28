import React, { useState } from 'react';
import { useProfiles } from '../../context/ProfileContext.jsx';

const inputClassName = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-red-600 focus:outline-none';

export default function ProfileSettings() {
  const { profiles, currentProfile, createProfile, updateProfile, deleteProfile, createInvite } = useProfiles();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingPassword, setEditingPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inviteCode, setInviteCode] = useState('');

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await createProfile({ name: newName, email: newEmail, password: newPassword });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNotice('Conta criada e adicionada à campanha.');
    } catch (submitError) {
      console.error('Erro ao criar conta de jogador:', submitError);
      setError('Não foi possível criar a conta. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (profile) => {
    setEditingId(profile.id);
    setEditingName(profile.name);
    setEditingPassword('');
    setError('');
    setNotice('');
  };

  const handleUpdate = async (event, profileId) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await updateProfile(profileId, {
        name: editingName,
        password: editingPassword || undefined,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setEditingId(null);
      setNotice('Perfil atualizado.');
    } catch (submitError) {
      console.error('Erro ao atualizar perfil:', submitError);
      setError('Não foi possível atualizar o perfil.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (profile) => {
    if (!window.confirm(`Remover "${profile.name}" desta campanha? A conta Supabase continuará existindo.`)) return;
    setError('');
    setNotice('');
    try {
      const result = await deleteProfile(profile.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNotice(`"${profile.name}" foi removido da campanha.`);
    } catch (deleteError) {
      console.error('Erro ao remover membro da campanha:', deleteError);
      setError('Não foi possível remover este membro.');
    }
  };

  const handleCreateInvite = async () => {
    setError('');
    setNotice('');
    try {
      const result = await createInvite();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setInviteCode(result.inviteCode);
      setNotice('Convite criado. Ele expira em 7 dias e pode ser usado até 10 vezes.');
    } catch (inviteError) {
      console.error('Erro ao criar convite:', inviteError);
      setError('Não foi possível criar o convite.');
    }
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-zinc-100">Configurações da campanha</h2>
        <p className="mt-1 text-sm text-zinc-400">Gerencie os membros desta campanha. As contas usam autenticação Supabase.</p>
      </div>

      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
        <h3 className="font-bold text-zinc-200">Criar conta de jogador</h3>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-zinc-400">Nome do perfil</span>
            <input required maxLength={60} value={newName} onChange={(event) => setNewName(event.target.value)} className={inputClassName} />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-zinc-400">E-mail para entrar</span>
            <input required type="email" autoComplete="off" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} className={inputClassName} />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-zinc-400">Senha inicial</span>
            <input required minLength={6} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClassName} />
          </label>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
        >
          <i className="fa-solid fa-user-plus me-2"></i>Criar conta
        </button>
        <p className="text-xs text-zinc-500">Compartilhe a senha inicial por um canal privado. O Mestre pode redefini-la nesta tela.</p>
      </form>

      <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
        <div>
          <h3 className="font-bold text-zinc-200">Convite para a campanha</h3>
          <p className="mt-1 text-xs text-zinc-500">Alternativamente, jogadores podem criar a própria conta e usar este código.</p>
        </div>
        <button type="button" onClick={handleCreateInvite} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-zinc-800">
          Gerar convite
        </button>
        {inviteCode && <p className="break-all rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-sm text-emerald-300">{inviteCode}</p>}
      </div>

      {(error || notice) && (
        <p role={error ? 'alert' : 'status'} className={`text-sm ${error ? 'text-red-400' : 'text-emerald-400'}`}>
          {error || notice}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-zinc-800">
        <div className="border-b border-zinc-800 bg-zinc-900/70 px-4 py-3">
          <h3 className="font-bold text-zinc-200">Membros da campanha</h3>
        </div>
        <ul className="divide-y divide-zinc-800">
          {profiles.map((profile) => (
            <li key={profile.id} className="p-4">
              {editingId === profile.id ? (
                <form onSubmit={(event) => handleUpdate(event, profile.id)} className="space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-zinc-400">Nome do perfil</span>
                    <input required maxLength={60} value={editingName} onChange={(event) => setEditingName(event.target.value)} className={inputClassName} />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-zinc-400">Nova senha (opcional)</span>
                    <input
                      type="password"
                      minLength={6}
                      autoComplete="new-password"
                      value={editingPassword}
                      onChange={(event) => setEditingPassword(event.target.value)}
                      placeholder="Deixe vazia para manter a senha atual"
                      className={inputClassName}
                    />
                  </label>
                  <div className="flex gap-2">
                    <button type="submit" disabled={submitting} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-60">Salvar</button>
                    <button type="button" onClick={() => setEditingId(null)} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800">Cancelar</button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-zinc-100">{profile.name}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">{profile.role === 'master' ? 'Mestre' : 'Jogador'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => startEditing(profile)} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800">
                      <i className="fa-solid fa-pen me-1.5"></i>Editar
                    </button>
                    {profile.id !== currentProfile?.id && profile.role !== 'master' && (
                      <button type="button" onClick={() => handleDelete(profile)} className="rounded-lg border border-red-900/70 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-950/60">
                        <i className="fa-solid fa-user-minus me-1.5"></i>Remover
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-zinc-500">
        Remover alguém tira apenas o acesso à campanha; não exclui a conta Supabase nem as fichas atribuídas a essa pessoa.
      </p>
    </section>
  );
}
