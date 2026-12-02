"""Populate the demo database through the real write paths.

Every store enters through ``stores.services.create_store``, every item through
``catalog.services.create_product``, and every number through
``inventory.services.record_movement``, so the command cannot write something
the staff surface would refuse (R11). A second run reports the same data and
adds nothing.
"""

from django.core.management.base import BaseCommand, CommandError

from apps.catalog.services import create_product, product_named
from apps.identity.permissions import can
from apps.identity.services import active_account_by_email
from apps.inventory.services import online_quantities, record_movement
from apps.stores.services import create_store, store_named

# ``record_movement`` takes "ONLINE" on the wire, so the shop never imports
# inventory's model to name a pool.
ONLINE = "ONLINE"

STORES = (
    {"name": "Camden", "address": "12 Parkway", "postal_code": "NW1 7AB"},
    {
        "name": "Shoreditch",
        "address": "48 Rivington Street",
        "postal_code": "EC2A 3QP",
    },
)

CATALOGUE = (
    {
        "name": "Ethiopia Guji",
        "description": "Washed, floral, 250 g.",
        "price": "12.50",
        "unit": "bag",
        "image": "shop/img/ethiopia-guji.png",
        "online": 12,
    },
    {
        "name": "House Blend",
        "description": "Chocolate and nuts, 250 g.",
        "price": "9.00",
        "unit": "bag",
        "image": "shop/img/house-blend.png",
        "online": 30,
    },
    {
        "name": "Kenya Nyeri",
        "description": "Blackcurrant and cane sugar, 250 g.",
        "price": "13.50",
        "unit": "bag",
        "image": "shop/img/kenya-nyeri.png",
        "online": 8,
    },
    {
        "name": "Decaf Colombia",
        "description": "Sugarcane decaf, 250 g.",
        "price": "11.00",
        "unit": "bag",
        "image": "shop/img/decaf-colombia.png",
        "online": 0,
    },
    {
        "name": "Ceramic Mug",
        "description": "300 ml stoneware mug.",
        "price": "8.00",
        "unit": "each",
        "image": "shop/img/ceramic-mug.png",
        "online": 20,
    },
    {
        "name": "Paper Filters",
        "description": "100 filters, size 02.",
        "price": "4.50",
        "unit": "pack",
        "image": "shop/img/paper-filters.png",
        "online": 2,
    },
)


class Command(BaseCommand):
    help = "Create the demo catalogue and record its online stock."

    def add_arguments(self, parser):
        parser.add_argument(
            "--email",
            required=True,
            help="An account that may record stock, normally an admin.",
        )

    def handle(self, *args, **options):
        email = options["email"]
        actor = active_account_by_email(email)
        if actor is None:
            raise CommandError(f"No active account exists with {email}.")
        if not can(actor, "stock.record"):
            raise CommandError(f"{email} may not record stock. Use an admin account.")
        if not can(actor, "store.create"):
            raise CommandError(f"{email} may not create stores. Use an admin account.")

        stores = 0
        for entry in STORES:
            if store_named(entry["name"]) is not None:
                self.stdout.write(f"{entry['name']}: already exists")
                continue
            create_store(actor, entry)
            stores += 1
            self.stdout.write(f"{entry['name']}: created")

        created = 0
        recorded = 0
        for entry in CATALOGUE:
            product = product_named(entry["name"])
            if product is None:
                product = self._create(entry)
                created += 1
                self.stdout.write(f"{product.name}: created")
            else:
                self.stdout.write(f"{product.name}: already in the catalogue")

            stocked = online_quantities([product.pk])
            if str(product.pk) in stocked:
                self.stdout.write(f"  already stocked ({stocked[str(product.pk)]})")
                continue
            if entry["online"] == 0:
                self.stdout.write("  left sold out")
                continue
            record_movement(
                actor,
                {
                    "product": product.pk,
                    "pool": ONLINE,
                    "type": "RECEIVED",
                    "quantity": str(entry["online"]),
                    "note": "Demo catalogue",
                },
            )
            recorded += 1
            self.stdout.write(f"  recorded {entry['online']} online")

        self.stdout.write(
            f"{stores} stores, {created} items created, "
            f"{recorded} online numbers recorded."
        )

    def _create(self, entry):
        """Create one item through the same write rule the staff API applies."""
        return create_product(
            name=entry["name"],
            description=entry["description"],
            price=entry["price"],
            unit=entry["unit"],
            image=entry["image"],
            sellable=True,
        )
