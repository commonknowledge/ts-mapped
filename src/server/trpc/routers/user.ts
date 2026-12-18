import { TRPCError } from "@trpc/server";
import z from "zod";
import { PASSWORD_REQUIREMENTS_NOT_MET } from "@/constants";
import { UserRole, passwordSchema, userSchema } from "@/models/User";
import {
  clearUserTrial,
  deleteUser,
  findUserById,
  listUsers,
  updateUser,
  updateUserRole,
} from "@/server/repositories/User";
import { getWorkOSClient } from "@/server/services/workos";
import {
  deleteWorkOSUser,
  verifyWorkOSPassword,
} from "@/server/services/workosAuth";
import { isPasswordStrengthError } from "@/server/utils/workosErrors";
import { protectedProcedure, router, superadminProcedure } from "../index";

export const userRouter = router({
  list: superadminProcedure.query(() => listUsers()),
  clearTrial: superadminProcedure
    .input(z.object({ userId: z.uuid() }))
    .mutation(async ({ input }) => {
      return clearUserTrial(input.userId);
    }),
  delete: superadminProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ input, ctx }) => {
      if (input.userId === ctx.user.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You cannot delete yourself",
        });
      }
      const user = await findUserById(input.userId);
      if (!user) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }
      await deleteUser(input.userId);
      if (user.workosUserId) {
        await deleteWorkOSUser(user.workosUserId);
      }
    }),
  updateRole: superadminProcedure
    .input(
      z.object({
        userId: z.string(),
        role: z.enum(UserRole).nullable(),
      }),
    )
    .mutation(async ({ input }) => {
      return updateUserRole(input.userId, input.role);
    }),
  update: protectedProcedure
    .input(userSchema.pick({ name: true, avatarUrl: true }).partial())
    .mutation(async ({ input, ctx }) => {
      const user = await updateUser(ctx.user.id, input);
      return user;
    }),

  updatePassword: protectedProcedure
    .input(
      z
        .object({
          // Only the new password must meet the rules: older passwords may
          // not, and WorkOS decides whether this one is correct
          currentPassword: z.string().min(1, "Enter your current password"),
          newPassword: passwordSchema,
          newPasswordValidation: passwordSchema,
        })
        .refine((data) => data.newPassword === data.newPasswordValidation, {
          message: "Passwords do not match.",
          path: ["newPasswordValidation"],
        }),
    )
    .mutation(async ({ input, ctx }) => {
      const workosUserId = await verifyWorkOSPassword({
        email: ctx.user.email,
        password: input.currentPassword,
      });
      const isCurrentUser =
        workosUserId !== null && workosUserId === ctx.user.workosUserId;
      if (!isCurrentUser) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Invalid credentials.",
        });
      }
      try {
        await getWorkOSClient().userManagement.updateUser({
          userId: workosUserId,
          password: input.newPassword,
        });
      } catch (error) {
        if (isPasswordStrengthError(error)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: PASSWORD_REQUIREMENTS_NOT_MET,
          });
        }
        throw error;
      }
    }),
});
