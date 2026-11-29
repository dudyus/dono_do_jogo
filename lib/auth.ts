"use client"

import type { Usuario } from "./api"

const KEY_USUARIO = "ddj_usuario"
const KEY_TOKEN = "ddj_token"

function armazenamentoAtual() {
  return sessionStorage.getItem(KEY_USUARIO) != null ? sessionStorage : localStorage
}

export function salvarSessao(usuario: Usuario, token: string, manterConectado = true) {
  if (typeof window === "undefined") return
  logout()
  const armazenamento = manterConectado ? localStorage : sessionStorage
  armazenamento.setItem(KEY_USUARIO, JSON.stringify(usuario))
  armazenamento.setItem(KEY_TOKEN, token)
}

/** Atualiza o perfil sem alterar a escolha de persistência da sessão. */
export function salvarUsuario(usuario: Usuario) {
  if (typeof window === "undefined") return
  armazenamentoAtual().setItem(KEY_USUARIO, JSON.stringify(usuario))
}

export function getUsuario(): Usuario | null {
  if (typeof window === "undefined") return null
  const raw = armazenamentoAtual().getItem(KEY_USUARIO)
  if (!raw) return null
  try {
    return JSON.parse(raw) as Usuario
  } catch {
    return null
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return armazenamentoAtual().getItem(KEY_TOKEN)
}

export function getUsuarioId(): number | null {
  return getUsuario()?.id ?? null
}

export function logout() {
  if (typeof window === "undefined") return
  for (const armazenamento of [sessionStorage, localStorage]) {
    armazenamento.removeItem(KEY_USUARIO)
    armazenamento.removeItem(KEY_TOKEN)
  }
}
