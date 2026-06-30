import { api } from "./client";
import type { LoginPayload, RegisterPayload, User } from "../types/auth";

export async function login(payload: LoginPayload) {
  const response = await api.post<{ access_token: string }>("/auth/login", payload);
  return response.data;
}

export async function register(payload: RegisterPayload) {
  const response = await api.post<User>("/auth/register", payload);
  return response.data;
}

export async function getMe() {
  const response = await api.get<User>("/users/me");
  return response.data;
}
