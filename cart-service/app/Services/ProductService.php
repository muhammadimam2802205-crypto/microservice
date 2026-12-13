<?php

namespace App\Services;

use App\Exceptions\ProductServiceUnavailable;
use Exception;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

class ProductService
{
    // Sama dengan daftar di gateway dan review-service: status yang berarti
    // "coba lagi sebentar". Status 500 dan 4xx tidak diulang.
    private const RETRYABLE = [408, 429, 502, 503, 504];

    /**
     * Memeriksa apakah produk ada.
     *
     * 200 -> true, 404 -> false (produk memang tidak ada, service sehat).
     * Kegagalan service dilempar sebagai ProductServiceUnavailable.
     */
    public function exists(int $productId): bool
    {
        try {
            $response = Http::baseUrl(config('services.product.url'))
                ->acceptJson()
                ->timeout((int) config('services.product.timeout', 1))
                ->retry(
                    // Argumen pertama adalah jumlah percobaan maksimum, bukan
                    // jumlah pengulangan: 2 berarti satu percobaan + satu ulangan.
                    2,
                    fn (int $attempt, Exception $exception) => $attempt * 100,
                    fn (Throwable $exception) => $this->shouldRetry($exception),
                    throw: false,
                )
                ->get("/products/{$productId}");
        } catch (ConnectionException $exception) {
            // Laravel tetap melempar ConnectionException walau throw: false.
            throw new ProductServiceUnavailable(
                'product-service tidak menjawab',
                0,
                $exception,
            );
        }

        if ($response->successful()) {
            return true;
        }

        if ($response->status() === 404) {
            return false;
        }

        throw new ProductServiceUnavailable(
            "product-service menjawab {$response->status()}",
        );
    }

    private function shouldRetry(Throwable $exception): bool
    {
        if ($exception instanceof ConnectionException) {
            return true;
        }

        return $exception instanceof RequestException
            && in_array($exception->response->status(), self::RETRYABLE, true);
    }
}
