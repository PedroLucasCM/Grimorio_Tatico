import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { DEFAULT_SYSTEM_ID, getGameSystem } from '../systems/index.js';

const ACTIVE_CAMPAIGN_KEY_PREFIX = 'grimorio_active_campaign_';
const ProfileContext = createContext(null);

function getStoredCampaignId(userId) {
  try {
    return window.localStorage.getItem(`${ACTIVE_CAMPAIGN_KEY_PREFIX}${userId}`);
  } catch (error) {
    console.error('Erro ao ler a campanha selecionada:', error);
    return null;
  }
}

function storeCampaignId(userId, campaignId) {
  try {
    if (campaignId) {
      window.localStorage.setItem(`${ACTIVE_CAMPAIGN_KEY_PREFIX}${userId}`, campaignId);
    } else {
      window.localStorage.removeItem(`${ACTIVE_CAMPAIGN_KEY_PREFIX}${userId}`);
    }
  } catch (error) {
    console.error('Erro ao salvar a campanha selecionada:', error);
  }
}

async function getFunctionError(error) {
  if (error?.context instanceof Response) {
    try {
      const body = await error.context.json();
      if (typeof body.error === 'string') return body.error;
    } catch (parseError) {
      console.error('Não foi possível ler a resposta da função Supabase:', parseError);
    }
  }
  return error?.message || 'A solicitação ao Supabase falhou.';
}

export function ProfileProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accountProfile, setAccountProfile] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [activeCampaignId, setActiveCampaignId] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user || null);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setWorkspaceError(error.message);
      setUser(data.session?.user || null);
      setAuthLoading(false);
    }).catch((error) => {
      if (!active) return;
      console.error('Erro ao recuperar a sessão Supabase:', error);
      setWorkspaceError('Não foi possível recuperar a sessão. Recarregue a página para tentar novamente.');
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const reloadWorkspace = useCallback(async (userId) => {
    if (!supabase || !userId) return { ok: false, error: 'É necessário entrar na conta.' };

    const [profileResult, membershipResult] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name')
        .eq('id', userId)
        .maybeSingle(),
      supabase
        .from('campaign_members')
        .select('campaign_id, member_role, campaigns(id, name, system_id)')
        .eq('user_id', userId),
    ]);

    if (profileResult.error) return { ok: false, error: profileResult.error.message };
    if (membershipResult.error) return { ok: false, error: membershipResult.error.message };

    const nextCampaigns = membershipResult.data.map((membership) => {
      const campaign = Array.isArray(membership.campaigns)
        ? membership.campaigns[0]
        : membership.campaigns;
      return campaign
        ? { ...campaign, memberRole: membership.member_role }
        : null;
    }).filter(Boolean);

    const preferredId = getStoredCampaignId(userId);
    const selectedCampaign = nextCampaigns.find((campaign) => campaign.id === preferredId) || null;

    setAccountProfile(profileResult.data);
    setCampaigns(nextCampaigns);
    setActiveCampaignId(selectedCampaign?.id || null);
    storeCampaignId(userId, selectedCampaign?.id || null);
    setWorkspaceError('');
    return { ok: true, campaigns: nextCampaigns };
  }, []);

  const retryWorkspace = useCallback(async () => {
    if (!user) return { ok: false, error: 'É necessário entrar na conta.' };
    try {
      const result = await reloadWorkspace(user.id);
      if (!result.ok) setWorkspaceError(result.error);
      return result;
    } catch (error) {
      console.error('Erro ao atualizar conta e campanhas:', error);
      const message = 'Não foi possível carregar as campanhas. Verifique a conexão e tente novamente.';
      setWorkspaceError(message);
      return { ok: false, error: message };
    }
  }, [reloadWorkspace, user]);

  useEffect(() => {
    let active = true;

    if (!user) {
      setAccountProfile(null);
      setCampaigns([]);
      setActiveCampaignId(null);
      setProfiles([]);
      setWorkspaceLoading(false);
      setMembersLoading(false);
      setWorkspaceError('');
      return undefined;
    }

    setWorkspaceLoading(true);
    reloadWorkspace(user.id).then((result) => {
      if (!active) return;
      if (!result.ok) setWorkspaceError(result.error);
      setWorkspaceLoading(false);
    }).catch((error) => {
      if (!active) return;
      console.error('Erro ao carregar conta e campanhas:', error);
      setWorkspaceError('Não foi possível carregar as campanhas. Verifique a conexão e tente novamente.');
      setWorkspaceLoading(false);
    });

    return () => {
      active = false;
    };
  }, [reloadWorkspace, user]);

  const refreshMembers = useCallback(async (campaignId = activeCampaignId) => {
    if (!supabase || !campaignId) {
      setProfiles([]);
      return { ok: true };
    }

    const { data, error } = await supabase
      .from('campaign_members')
      .select('user_id, member_role, profiles(id, display_name)')
      .eq('campaign_id', campaignId);

    if (error) return { ok: false, error: error.message };

    setProfiles(data.map((member) => {
      const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
      return {
        id: member.user_id,
        name: profile?.display_name || 'Jogador',
        role: member.member_role,
      };
    }));
    return { ok: true };
  }, [activeCampaignId]);

  useEffect(() => {
    let active = true;

    if (!user || !activeCampaignId) {
      setProfiles([]);
      setMembersLoading(false);
      return undefined;
    }

    setMembersLoading(true);
    refreshMembers(activeCampaignId).then((result) => {
      if (!active) return;
      if (!result.ok) setWorkspaceError(result.error);
      setMembersLoading(false);
    }).catch((error) => {
      if (!active) return;
      console.error('Erro ao carregar membros da campanha:', error);
      setWorkspaceError('Não foi possível carregar os membros da campanha.');
      setMembersLoading(false);
    });

    return () => {
      active = false;
    };
  }, [activeCampaignId, refreshMembers, user]);

  const login = useCallback(async (email, password) => {
    if (!supabase) return { ok: false, error: 'O Supabase não está configurado neste app.' };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? { ok: false, error: error.message } : { ok: true };
  }, []);

  const signUp = useCallback(async ({ name, email, password }) => {
    if (!supabase) return { ok: false, error: 'O Supabase não está configurado neste app.' };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() } },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, confirmationRequired: !data.session };
  }, []);

  const logout = useCallback(async () => {
    if (!supabase) return { ok: false, error: 'O Supabase não está configurado neste app.' };
    if (user?.id) storeCampaignId(user.id, null);
    const { error } = await supabase.auth.signOut();
    return error ? { ok: false, error: error.message } : { ok: true };
  }, [user?.id]);

  const exitCampaign = useCallback(() => {
    if (user?.id) storeCampaignId(user.id, null);
    setActiveCampaignId(null);
  }, [user?.id]);

  const createCampaign = useCallback(async (name, systemId = DEFAULT_SYSTEM_ID) => {
    if (!supabase || !user) return { ok: false, error: 'Entre na conta antes de criar uma campanha.' };
    const normalizedName = name.trim();
    if (!normalizedName) return { ok: false, error: 'Informe o nome da campanha.' };
    const system = getGameSystem(systemId);
    if (!system || !system.available) {
      return { ok: false, error: 'Este sistema ainda não está disponível.' };
    }

    const { data, error } = await supabase
      .from('campaigns')
      .insert({ name: normalizedName, created_by: user.id, system_id: system.id })
      .select('id, name, system_id')
      .single();

    if (error) return { ok: false, error: error.message };
    const result = await reloadWorkspace(user.id);
    if (!result.ok) return result;
    setActiveCampaignId(data.id);
    storeCampaignId(user.id, data.id);
    return { ok: true };
  }, [reloadWorkspace, user]);

  const joinCampaign = useCallback(async (inviteCode) => {
    if (!supabase || !user) return { ok: false, error: 'Entre na conta antes de entrar em uma campanha.' };
    const { data: campaignId, error } = await supabase.rpc('join_campaign', {
      target_invite_code: inviteCode.trim(),
    });
    if (error) return { ok: false, error: error.message };
    const result = await reloadWorkspace(user.id);
    if (!result.ok) return result;
    setActiveCampaignId(campaignId);
    storeCampaignId(user.id, campaignId);
    return { ok: true };
  }, [reloadWorkspace, user]);

  const createInvite = useCallback(async () => {
    if (!supabase || !activeCampaignId) {
      return { ok: false, error: 'Selecione uma campanha antes de criar um convite.' };
    }

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('campaign_invites')
      .insert({
        campaign_id: activeCampaignId,
        expires_at: expiresAt,
        max_uses: 10,
      })
      .select('invite_code')
      .single();

    if (error) return { ok: false, error: error.message };
    return { ok: true, inviteCode: data.invite_code };
  }, [activeCampaignId]);

  const selectCampaign = useCallback((campaignId) => {
    if (!campaigns.some((campaign) => campaign.id === campaignId)) return;
    setActiveCampaignId(campaignId);
    storeCampaignId(user?.id, campaignId);
  }, [campaigns, user?.id]);

  const createProfile = useCallback(async ({ name, email, password }) => {
    if (!supabase || !activeCampaignId) {
      return { ok: false, error: 'Selecione uma campanha antes de criar perfis.' };
    }
    const { data, error } = await supabase.functions.invoke('manage-campaign-member', {
      body: {
        action: 'create',
        campaignId: activeCampaignId,
        name: name.trim(),
        email: email.trim(),
        password,
      },
    });
    if (error) return { ok: false, error: await getFunctionError(error) };
    if (data?.error) return { ok: false, error: data.error };
    const refreshResult = await refreshMembers();
    return refreshResult.ok ? { ok: true } : refreshResult;
  }, [activeCampaignId, refreshMembers]);

  const updateProfile = useCallback(async (profileId, { name, password }) => {
    if (!supabase || !activeCampaignId) {
      return { ok: false, error: 'Selecione uma campanha antes de editar perfis.' };
    }
    const normalizedName = name.trim();
    if (!normalizedName) return { ok: false, error: 'Informe um nome para o perfil.' };

    if (profileId === user?.id) {
      const { error: nameError } = await supabase
        .from('profiles')
        .update({ display_name: normalizedName })
        .eq('id', profileId);
      if (nameError) return { ok: false, error: nameError.message };

      if (password) {
        const { error: passwordError } = await supabase.auth.updateUser({ password });
        if (passwordError) return { ok: false, error: passwordError.message };
      }
    } else {
      const { data, error } = await supabase.functions.invoke('manage-campaign-member', {
        body: {
          action: 'update',
          campaignId: activeCampaignId,
          profileId,
          name: normalizedName,
          ...(password ? { password } : {}),
        },
      });
      if (error) return { ok: false, error: await getFunctionError(error) };
      if (data?.error) return { ok: false, error: data.error };
    }

    const refreshResult = await refreshMembers();
    return refreshResult.ok ? { ok: true } : refreshResult;
  }, [activeCampaignId, refreshMembers, user?.id]);

  const deleteProfile = useCallback(async (profileId) => {
    if (!supabase || !activeCampaignId) {
      return { ok: false, error: 'Selecione uma campanha antes de remover perfis.' };
    }
    if (profileId === user?.id) return { ok: false, error: 'Não é possível remover sua própria conta da campanha.' };

    const { error } = await supabase
      .from('campaign_members')
      .delete()
      .eq('campaign_id', activeCampaignId)
      .eq('user_id', profileId);
    if (error) return { ok: false, error: error.message };

    const refreshResult = await refreshMembers();
    return refreshResult.ok ? { ok: true } : refreshResult;
  }, [activeCampaignId, refreshMembers, user?.id]);

  const activeCampaign = campaigns.find((campaign) => campaign.id === activeCampaignId) || null;
  const currentProfile = user
    ? {
      id: user.id,
      name: profiles.find((profile) => profile.id === user.id)?.name || accountProfile?.display_name || 'Usuário',
      role: activeCampaign?.memberRole || 'player',
    }
    : null;

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    loading: authLoading || workspaceLoading || membersLoading,
    error: workspaceError,
    user,
    profiles,
    currentProfile,
    campaigns,
    activeCampaign,
    isMaster: activeCampaign?.memberRole === 'master',
    login,
    signUp,
    logout,
    createCampaign,
    joinCampaign,
    createInvite,
    retryWorkspace,
    selectCampaign,
    exitCampaign,
    createProfile,
    updateProfile,
    deleteProfile,
  }), [
    authLoading,
    workspaceLoading,
    membersLoading,
    workspaceError,
    user,
    profiles,
    currentProfile,
    campaigns,
    activeCampaign,
    login,
    signUp,
    logout,
    createCampaign,
    joinCampaign,
    createInvite,
    retryWorkspace,
    selectCampaign,
    exitCampaign,
    createProfile,
    updateProfile,
    deleteProfile,
  ]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfiles() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('useProfiles must be used within ProfileProvider');
  return context;
}
