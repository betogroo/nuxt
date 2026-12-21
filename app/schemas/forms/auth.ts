import { z } from 'zod'

export const loginPasswordSchema = z.object({
  email: z.email('E-mail inválido.').trim().min(1, 'O e-mail é obrigatório.'),
  password: z.string().min(1, 'A senha é obrigatória.'),
})

export const loginMagicLinkSchema = z.object({
  email: z.email('E-mail inválido.').trim().min(1, 'O e-mail é obrigatório.'),
})

export const loginOtpSchema = z.object({
  email: z.email('E-mail inválido.').trim().min(1, 'O e-mail é obrigatório.'),
  otpCode: z.string().min(1, 'O código OTP é obrigatório.'),
})

export const registerSchema = z.object({
  email: z.email('E-mail inválido.').trim().min(1, 'O e-mail é obrigatório.'),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres.'),
})

export const forgotPasswordSchema = z.object({
  email: z.email('E-mail inválido.').trim().min(1, 'O e-mail é obrigatório.'),
})

export const resetPasswordSchema = z
  .object({
    password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres.'),
    confirmPassword: z.string().min(1, 'Confirme a nova senha.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem.',
    path: ['confirmPassword'],
  })

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'A senha atual é obrigatória.'),
    newPassword: z.string().min(6, 'A nova senha deve ter no mínimo 6 caracteres.'),
    confirmPassword: z.string().min(1, 'Confirme a nova senha.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'As senhas não coincidem.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'A nova senha deve ser diferente da senha atual.',
    path: ['newPassword'],
  })

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
