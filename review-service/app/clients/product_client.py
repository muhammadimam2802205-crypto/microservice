
# app/clients/product_client.py
# Klien HTTP untuk berkomunikasi dengan product-service.
# Timeout dan retry dipasang di sini, karena requests tidak punya batas waktu
# bawaan: tanpa timeout, satu panggilan bisa menggantung selamanya.

import os

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from app.exceptions import ProductServiceUnavailableError

DEFAULT_PRODUCT_SERVICE_URL = "http://localhost:3000"

# Batas per fase: menunggu koneksi dan menunggu data berikutnya.
TIMEOUT_SECONDS = 1

# total=1 berarti satu pengulangan, jadi paling banyak dua percobaan.
# Waktu terburuknya harus tetap di bawah batas proxy gateway.
retry = Retry(
    total=1,
    backoff_factor=0.1,
    backoff_jitter=0.1,
    status_forcelist=[408, 429, 502, 503, 504],
    allowed_methods=["GET"],
    respect_retry_after_header=True,
    raise_on_status=False,
)

# Satu sesi dipakai bersama, supaya koneksi bisa dipakai ulang.
session = requests.Session()
session.mount("http://", HTTPAdapter(max_retries=retry))
session.mount("https://", HTTPAdapter(max_retries=retry))


def product_exists(product_id):
    # Alamat dibaca ketika fungsi dipanggil, supaya mudah diganti saat menguji.
    base_url = os.getenv("PRODUCT_SERVICE_URL", DEFAULT_PRODUCT_SERVICE_URL)

    try:
        response = session.get(
            f"{base_url}/products/{product_id}",
            timeout=TIMEOUT_SECONDS,
        )
    except requests.RequestException as error:
        raise ProductServiceUnavailableError(
            "Product service tidak dapat dihubungi"
        ) from error

    if response.status_code == 404:
        return False

    if not response.ok:
        raise ProductServiceUnavailableError(
            f"Product service membalas error {response.status_code}"
        )

    return True
