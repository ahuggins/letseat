import InputError from "@/Components/InputError";
import InputLabel from "@/Components/InputLabel";
import PrimaryButton from "@/Components/PrimaryButton";
import TextInput from "@/Components/TextInput";
import { router, useForm } from "@inertiajs/react";
import { FormEventHandler } from "react";

type MealPlanShare = {
    id: number;
    viewer_id: number;
    viewer_name: string;
    viewer_email: string;
    status: "pending" | "accepted";
    accepted_at: string | null;
    created_at: string;
};

type MealPlanIncomingInvite = {
    id: number;
    owner_id: number;
    owner_name: string;
    owner_email: string;
    created_at: string;
};

type MealPlanShareReceived = {
    id: number;
    owner_id: number;
    owner_name: string;
    owner_email: string;
    accepted_at: string | null;
    created_at: string;
};

export default function MealPlanSharingForm({
    className = "",
    mealPlanShares,
    mealPlanIncomingInvites,
    mealPlanSharesReceived,
}: {
    className?: string;
    mealPlanShares: MealPlanShare[];
    mealPlanIncomingInvites: MealPlanIncomingInvite[];
    mealPlanSharesReceived: MealPlanShareReceived[];
}) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: "",
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        post(route("profile.meal-plan-shares.store"), {
            preserveScroll: true,
            errorBag: "storeMealPlanShare",
            onSuccess: () => reset("email"),
        });
    };

    function removeShare(viewerId: number) {
        router.delete(route("profile.meal-plan-shares.destroy", viewerId), {
            preserveScroll: true,
        });
    }

    function acceptInvite(ownerId: number) {
        router.patch(
            route("profile.meal-plan-shares.accept", ownerId),
            undefined,
            {
                preserveScroll: true,
            },
        );
    }

    function declineInvite(ownerId: number) {
        router.delete(route("profile.meal-plan-shares.decline", ownerId), {
            preserveScroll: true,
        });
    }

    function leaveSharedMealPlans(ownerId: number) {
        router.delete(route("profile.meal-plan-shares.leave", ownerId), {
            preserveScroll: true,
        });
    }

    const pendingOutgoing = mealPlanShares.filter(
        (share) => share.status === "pending",
    );
    const acceptedOutgoing = mealPlanShares.filter(
        (share) => share.status === "accepted",
    );

    return (
        <section
            className={className}
            data-testid="profile-meal-plan-sharing-section"
        >
            <header>
                <h2 className="text-lg font-medium text-zinc-900">
                    Meal Plan Sharing
                </h2>

                <p className="mt-1 text-sm text-zinc-600">
                    Send a meal plan invite. They must accept before you both
                    can open the same saved meal plan lists.
                </p>
            </header>

            <form
                onSubmit={submit}
                className="mt-6 space-y-4"
                data-testid="profile-meal-plan-sharing-form"
            >
                <div>
                    <InputLabel
                        htmlFor="meal_plan_share_email"
                        value="User email"
                    />

                    <TextInput
                        id="meal_plan_share_email"
                        type="email"
                        className="mt-1 block w-full rounded-xl border-red-200 bg-red-50 text-zinc-900 placeholder:text-zinc-500 focus:border-red-400 focus:ring-red-200"
                        value={data.email}
                        onChange={(e) => setData("email", e.target.value)}
                        required
                        autoComplete="email"
                        placeholder="name@example.com"
                        data-testid="profile-meal-plan-sharing-email-input"
                    />

                    <InputError className="mt-2" message={errors.email} />
                </div>

                <div className="flex items-center gap-4">
                    <PrimaryButton
                        className="rounded-full bg-red-500 px-5 py-2 text-white hover:bg-red-600 focus:bg-red-600 active:bg-red-700 focus:ring-red-300"
                        disabled={processing}
                        data-testid="profile-meal-plan-sharing-submit"
                    >
                        Save
                    </PrimaryButton>
                </div>
            </form>

            <div
                className="mt-6"
                data-testid="profile-meal-plan-sharing-list-wrapper"
            >
                {mealPlanIncomingInvites.length ? (
                    <div className="mb-6">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                            Pending invites for you
                        </p>
                        <ul className="space-y-2">
                            {mealPlanIncomingInvites.map((invite) => (
                                <li
                                    key={invite.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/50 px-3 py-2"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-zinc-800">
                                            {invite.owner_name}
                                        </p>
                                        <p className="truncate text-xs text-zinc-600">
                                            {invite.owner_email}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                acceptInvite(invite.owner_id)
                                            }
                                            className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
                                        >
                                            Accept
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                declineInvite(invite.owner_id)
                                            }
                                            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100"
                                        >
                                            Decline
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}

                {pendingOutgoing.length ? (
                    <div className="mb-6">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                            Pending invites you sent
                        </p>
                        <ul className="space-y-2">
                            {pendingOutgoing.map((share) => (
                                <li
                                    key={share.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/50 px-3 py-2"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-zinc-800">
                                            {share.viewer_name}
                                        </p>
                                        <p className="truncate text-xs text-zinc-600">
                                            {share.viewer_email}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            removeShare(share.viewer_id)
                                        }
                                        className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
                                    >
                                        Cancel invite
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}

                {acceptedOutgoing.length ? (
                    <div className="mb-6">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                            Shared meal plan members
                        </p>
                        <ul className="space-y-2">
                            {acceptedOutgoing.map((share) => (
                                <li
                                    key={share.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/50 px-3 py-2"
                                    data-testid={`profile-meal-plan-sharing-item-${share.viewer_id}`}
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-zinc-800">
                                            {share.viewer_name}
                                        </p>
                                        <p className="truncate text-xs text-zinc-600">
                                            {share.viewer_email}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            removeShare(share.viewer_id)
                                        }
                                        className="rounded-full border border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100"
                                    >
                                        Remove member
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}

                {mealPlanSharesReceived.length ? (
                    <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-red-700/80">
                            Meal plans shared with you
                        </p>
                        <ul className="space-y-2">
                            {mealPlanSharesReceived.map((share) => (
                                <li
                                    key={share.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/50 px-3 py-2"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-zinc-800">
                                            {share.owner_name}
                                        </p>
                                        <p className="truncate text-xs text-zinc-600">
                                            {share.owner_email}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            leaveSharedMealPlans(share.owner_id)
                                        }
                                        className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100"
                                    >
                                        Leave shared meal plans
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}

                {!mealPlanIncomingInvites.length &&
                !pendingOutgoing.length &&
                !acceptedOutgoing.length &&
                !mealPlanSharesReceived.length ? (
                    <p
                        className="text-sm text-zinc-500"
                        data-testid="profile-meal-plan-sharing-empty"
                    >
                        No meal plan invitations or shared members yet.
                    </p>
                ) : null}
            </div>
        </section>
    );
}
