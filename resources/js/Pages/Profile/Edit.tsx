import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import DeleteUserForm from "./Partials/DeleteUserForm";
import ExtensionTokensForm from "./Partials/ExtensionTokensForm";
import MealPlanSharingForm from "./Partials/MealPlanSharingForm";
import NotesSharingForm from "./Partials/NotesSharingForm";
import PantrySharingForm from "./Partials/PantrySharingForm";
import UpdatePasswordForm from "./Partials/UpdatePasswordForm";
import UpdateProfileInformationForm from "./Partials/UpdateProfileInformationForm";
import { Head } from "@inertiajs/react";
import { PageProps } from "@/types";
import { useState } from "react";

type ProfileTab = "account" | "notes" | "pantry" | "mealPlans" | "extension";

export default function Edit({
    auth,
    mustVerifyEmail,
    status,
    noteShares,
    noteIncomingInvites,
    noteSharesReceived,
    pantryShares,
    pantryIncomingInvites,
    pantrySharesReceived,
    mealPlanShares,
    mealPlanIncomingInvites,
    mealPlanSharesReceived,
    extensionTokens,
}: PageProps<{
    mustVerifyEmail: boolean;
    status?: string;
    noteShares: Array<{
        id: number;
        viewer_id: number;
        viewer_name: string;
        viewer_email: string;
        status: "pending" | "accepted";
        accepted_at: string | null;
        created_at: string;
    }>;
    noteIncomingInvites: Array<{
        id: number;
        owner_id: number;
        owner_name: string;
        owner_email: string;
        created_at: string;
    }>;
    noteSharesReceived: Array<{
        id: number;
        owner_id: number;
        owner_name: string;
        owner_email: string;
        accepted_at: string | null;
        created_at: string;
    }>;
    pantryShares: Array<{
        id: number;
        viewer_id: number;
        viewer_name: string;
        viewer_email: string;
        status: "pending" | "accepted";
        accepted_at: string | null;
        created_at: string;
    }>;
    pantryIncomingInvites: Array<{
        id: number;
        owner_id: number;
        owner_name: string;
        owner_email: string;
        created_at: string;
    }>;
    pantrySharesReceived: Array<{
        id: number;
        owner_id: number;
        owner_name: string;
        owner_email: string;
        accepted_at: string | null;
        created_at: string;
    }>;
    mealPlanShares: Array<{
        id: number;
        viewer_id: number;
        viewer_name: string;
        viewer_email: string;
        status: "pending" | "accepted";
        accepted_at: string | null;
        created_at: string;
    }>;
    mealPlanIncomingInvites: Array<{
        id: number;
        owner_id: number;
        owner_name: string;
        owner_email: string;
        created_at: string;
    }>;
    mealPlanSharesReceived: Array<{
        id: number;
        owner_id: number;
        owner_name: string;
        owner_email: string;
        accepted_at: string | null;
        created_at: string;
    }>;
    extensionTokens: Array<{
        id: number;
        name: string;
        abilities: string[];
        last_used_at: string | null;
        created_at: string;
    }>;
}>) {
    const [activeTab, setActiveTab] = useState<ProfileTab>("account");

    const tabs: Array<{
        key: ProfileTab;
        label: string;
        badgeCount?: number;
        needsAttention?: boolean;
    }> = [
        { key: "account", label: "Account" },
        {
            key: "notes",
            label: "Notes Sharing",
            badgeCount: noteIncomingInvites.length,
            needsAttention: noteIncomingInvites.length > 0,
        },
        {
            key: "pantry",
            label: "Pantry Sharing",
            badgeCount: pantryIncomingInvites.length,
            needsAttention: pantryIncomingInvites.length > 0,
        },
        {
            key: "mealPlans",
            label: "Meal Plan Sharing",
            badgeCount: mealPlanIncomingInvites.length,
            needsAttention: mealPlanIncomingInvites.length > 0,
        },
        { key: "extension", label: "Chrome Extension" },
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <h2 className="font-semibold text-xl text-zinc-900 leading-tight">
                    Profile
                </h2>
            }
        >
            <Head title="Profile" />

            <div className="bg-white py-6 sm:py-10">
                <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                    <div className="order-2 min-w-0 flex-1 space-y-6 lg:order-1">
                    {activeTab === "account" ? (
                        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                            <div className="divide-y divide-red-200">
                                <div className="p-4 sm:p-8">
                                    <UpdateProfileInformationForm
                                        mustVerifyEmail={mustVerifyEmail}
                                        status={status}
                                        className="max-w-xl"
                                    />
                                </div>

                                <div className="p-4 sm:p-8">
                                    <UpdatePasswordForm className="max-w-xl" />
                                </div>

                                <div className="p-4 sm:p-8">
                                    <DeleteUserForm className="max-w-xl" />
                                </div>
                            </div>
                        </section>
                    ) : null}

                    {activeTab === "notes" ? (
                        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                            <div className="divide-y divide-red-200">
                                <div className="p-4 sm:p-8">
                                    <NotesSharingForm
                                        className="max-w-xl"
                                        noteShares={noteShares}
                                        noteIncomingInvites={
                                            noteIncomingInvites
                                        }
                                        noteSharesReceived={noteSharesReceived}
                                    />
                                </div>
                            </div>
                        </section>
                    ) : null}

                    {activeTab === "pantry" ? (
                        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                            <div className="divide-y divide-red-200">
                                <div className="p-4 sm:p-8">
                                    <PantrySharingForm
                                        className="max-w-xl"
                                        pantryShares={pantryShares}
                                        pantryIncomingInvites={
                                            pantryIncomingInvites
                                        }
                                        pantrySharesReceived={
                                            pantrySharesReceived
                                        }
                                    />
                                </div>
                            </div>
                        </section>
                    ) : null}

                    {activeTab === "extension" ? (
                        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                            <div className="divide-y divide-red-200">
                                <div className="p-4 sm:p-8">
                                    <ExtensionTokensForm
                                        className="max-w-2xl"
                                        initialTokens={extensionTokens}
                                    />
                                </div>
                            </div>
                        </section>
                    ) : null}

                    {activeTab === "mealPlans" ? (
                        <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
                            <div className="divide-y divide-red-200">
                                <div className="p-4 sm:p-8">
                                    <MealPlanSharingForm
                                        className="max-w-xl"
                                        mealPlanShares={mealPlanShares}
                                        mealPlanIncomingInvites={
                                            mealPlanIncomingInvites
                                        }
                                        mealPlanSharesReceived={
                                            mealPlanSharesReceived
                                        }
                                    />
                                </div>
                            </div>
                        </section>
                    ) : null}
                    </div>

                    <nav className="order-1 w-full shrink-0 lg:order-2 lg:w-48">
                        <div className="flex gap-4 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible">
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.key;

                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setActiveTab(tab.key)}
                                        className={`flex shrink-0 items-center justify-between gap-2 whitespace-nowrap border-b-2 py-1.5 text-sm transition-colors lg:border-b-0 lg:border-l-2 lg:px-3 lg:py-1.5 ${
                                            isActive
                                                ? "border-red-500 font-semibold text-red-700"
                                                : "border-transparent text-zinc-500 hover:text-red-700"
                                        }`}
                                    >
                                        {tab.label}
                                        {tab.badgeCount &&
                                        tab.badgeCount > 0 ? (
                                            <span
                                                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold leading-none ${
                                                    tab.needsAttention
                                                        ? "bg-red-500 text-white"
                                                        : "bg-red-100 text-red-700"
                                                }`}
                                                aria-label={`${tab.badgeCount} ${tab.label} items`}
                                            >
                                                {tab.badgeCount}
                                            </span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>
                    </nav>
                </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
