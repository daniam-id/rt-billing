| route | tanpaToken | tandaTanganPalsu | algNone | kedaluwarsa | adminRtLain | ketua_rt | bendahara | warga | adminDiturunkanTokenLama | hashDikosongkanTokenLama | sessionVersionNaikTokenLama | kontrolAdmin |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| GET /api/v1/households | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| GET /api/v1/households/:id | 401 | 401 | 401 | 401 | 404 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| POST /api/v1/households | 401 | 401 | 401 | 401 | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 401 | 201 UBAH |
| PUT /api/v1/households/:id | 401 | 401 | 401 | 401 | 404 | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 401 | 200 UBAH |
| DELETE /api/v1/households/:id | 401 | 401 | 401 | 401 | 404 | 204 UBAH | 204 UBAH | 204 UBAH | 204 UBAH | 204 UBAH | 401 | 204 UBAH |
| POST /api/v1/billing/initialize | 401 | 401 | 401 | 401 | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 401 | 201 UBAH |
| POST /api/v1/billing/complete | 401 | 401 | 401 | 401 | 409 | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 401 | 200 UBAH |
| DELETE /api/v1/billing/reset/:period | 401 | 401 | 401 | 401 | 200 | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 401 | 200 UBAH |
| PUT /api/v1/billing/meter/:id | 401 | 401 | 401 | 401 | 404 | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 401 | 200 UBAH |
| PUT /api/v1/billing/pay/:id | 401 | 401 | 401 | 401 | 404 | 403 | 403 | 403 | 403 | 200 UBAH | 401 | 200 UBAH |
| POST /api/v1/billing/void/:id | 401 | 401 | 401 | 401 | 404 | 403 | 403 | 403 | 403 | 200 UBAH | 401 | 200 UBAH |
| GET /api/v1/billing/events | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| GET /api/v1/billing/records | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| GET /api/v1/dashboard | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| GET /api/v1/dashboard/periods | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| GET /api/v1/bill-types | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| POST /api/v1/bill-types | 401 | 401 | 401 | 401 | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 201 UBAH | 401 | 201 UBAH |
| PUT /api/v1/bill-types/:id | 401 | 401 | 401 | 401 | 404 | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 401 | 200 UBAH |
| GET /api/v1/rt | 401 | 401 | 401 | 401 | 200 | 200 | 200 | 200 | 200 | 200 | 401 | 200 |
| PUT /api/v1/rt | 401 | 401 | 401 | 401 | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 200 UBAH | 401 | 200 UBAH |
| POST /api/v1/account/email | 401 | 401 | 401 | 401 | 202 TOKEN | 202 TOKEN | 202 TOKEN | 202 TOKEN | 202 TOKEN | 400 | 401 | 202 TOKEN |
