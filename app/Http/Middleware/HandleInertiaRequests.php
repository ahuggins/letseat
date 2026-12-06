<?php

namespace App\Http\Middleware;

use App\Models\MealPlan;
use App\Models\MealPlanShare;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return array_merge(parent::share($request), [
            'environment' => app()->environment(),
            'auth' => [
                'user' => $request->user(),
            ],
            'navigation' => [
                'recentMealPlan' => fn () => $this->resolveRecentMealPlan($request),
            ],
        ]);
        // return [
        //     ...parent::share($request),
        //     'auth' => [
        //         'user' => $request->user(),
        //     ],
        // ];
    }

    private function resolveRecentMealPlan(Request $request): ?array
    {
        if (! $request->user()) {
            return null;
        }

        if (! Schema::hasTable('meal_plans') || ! Schema::hasTable('meal_plan_shares')) {
            return null;
        }

        $viewerId = (int) $request->user()->id;
        $memberIds = $this->resolveMealPlanMemberIds($viewerId);

        $recentPlan = MealPlan::query()
            ->whereIn('user_id', $memberIds->all(), 'and', false)
            ->with('user:id,name,email')
            ->latest()
            ->first();

        if (! $recentPlan) {
            return null;
        }

        return [
            'id' => $recentPlan->id,
            'name' => $recentPlan->name,
            'user_id' => $recentPlan->user_id,
            'owner_name' => $recentPlan->user?->name,
            'is_shared' => (int) $recentPlan->user_id !== $viewerId,
        ];
    }

    private function resolveMealPlanMemberIds(int $userId): Collection
    {
        $acceptedShares = MealPlanShare::query()
            ->accepted()
            ->where(function ($builder) use ($userId) {
                $builder
                    ->where('owner_user_id', $userId)
                    ->orWhere('viewer_user_id', $userId);
            })
            ->get(['owner_user_id', 'viewer_user_id']);

        return collect([$userId])
            ->concat($acceptedShares->pluck('owner_user_id'))
            ->concat($acceptedShares->pluck('viewer_user_id'))
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values();
    }
}
