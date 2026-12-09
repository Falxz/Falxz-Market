import uuid

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    CheckConstraint,
    UniqueConstraint,
    Index,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from .database import Base


class Order(Base):
    __tablename__ = "orders"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    order_number = Column(String(40), nullable=False, unique=True)

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    recipient_email = Column(String(254), nullable=False)

    status = Column(
        String(30),
        nullable=False,
        default="pending_payment",
        server_default=text("'pending_payment'"),
    )

    currency = Column(
        String(3),
        nullable=False,
        default="IDR",
        server_default=text("'IDR'"),
    )

    subtotal = Column(Numeric(14, 2), nullable=False)
    discount_amount = Column(
        Numeric(14, 2), nullable=False, default=0,
        server_default=text("0"),
    )
    shipping_fee = Column(
        Numeric(14, 2), nullable=False, default=0,
        server_default=text("0"),
    )
    tax_amount = Column(
        Numeric(14, 2), nullable=False, default=0,
        server_default=text("0"),
    )
    total_amount = Column(Numeric(14, 2), nullable=False)

    customer_note = Column(Text, nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

    items = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan",
    )
    payments = relationship(
        "Payment",
        back_populates="order",
    )
    status_history = relationship(
        "OrderStatusHistory",
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="OrderStatusHistory.created_at",
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending_payment', 'paid', 'processing', "
            "'completed', 'cancelled', 'refunded')",
            name="ck_orders_status",
        ),
        CheckConstraint("subtotal >= 0", name="ck_orders_subtotal"),
        CheckConstraint(
            "discount_amount >= 0 AND discount_amount <= subtotal",
            name="ck_orders_discount",
        ),
        CheckConstraint("shipping_fee >= 0", name="ck_orders_shipping"),
        CheckConstraint("tax_amount >= 0", name="ck_orders_tax"),
        CheckConstraint("total_amount >= 0", name="ck_orders_total"),
        Index("ix_orders_user_created", "user_id", "created_at"),
        Index("ix_orders_status_created", "status", "created_at"),
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
    )

    product_id = Column(
        UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="SET NULL"),
        nullable=True,
    )

    variant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("product_variants.id", ondelete="SET NULL"),
        nullable=True,
    )

    product_name = Column(String(180), nullable=False)
    product_slug = Column(String(200), nullable=True)
    variant_name = Column(String(160), nullable=True)
    duration_days = Column(Integer, nullable=True)

    unit_price = Column(Numeric(14, 2), nullable=False)
    quantity = Column(Integer, nullable=False)
    line_total = Column(Numeric(14, 2), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    order = relationship("Order", back_populates="items")

    __table_args__ = (
        CheckConstraint("unit_price >= 0", name="ck_order_items_unit_price"),
        CheckConstraint("quantity > 0", name="ck_order_items_quantity"),
        CheckConstraint("line_total >= 0", name="ck_order_items_line_total"),
        CheckConstraint(
            "duration_days IS NULL OR duration_days > 0",
            name="ck_order_items_duration",
        ),
        Index("ix_order_items_order", "order_id"),
    )


class Payment(Base):
    __tablename__ = "payments"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="RESTRICT"),
        nullable=False,
    )

    provider = Column(String(60), nullable=False)
    method = Column(String(30), nullable=False)

    provider_transaction_id = Column(String(160), nullable=True)
    provider_event_id = Column(String(160), nullable=True)
    provider_reference = Column(String(160), nullable=True)

    payment_url = Column(Text, nullable=True)
    amount = Column(Numeric(14, 2), nullable=False)
    currency = Column(
        String(3),
        nullable=False,
        default="IDR",
        server_default=text("'IDR'"),
    )

    status = Column(
        String(20),
        nullable=False,
        default="pending",
        server_default=text("'pending'"),
    )

    failure_reason = Column(Text, nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

    order = relationship("Order", back_populates="payments")

    __table_args__ = (
        CheckConstraint(
            "method IN ('qris', 'virtual_account', 'ewallet', "
            "'bank_transfer', 'other')",
            name="ck_payments_method",
        ),
        CheckConstraint(
            "status IN ('pending', 'paid', 'failed', 'expired', 'refunded')",
            name="ck_payments_status",
        ),
        CheckConstraint("amount >= 0", name="ck_payments_amount"),
        UniqueConstraint(
            "provider",
            "provider_transaction_id",
            name="uq_payment_provider_transaction",
        ),
        UniqueConstraint(
            "provider",
            "provider_event_id",
            name="uq_payment_provider_event",
        ),
        Index("ix_payments_order", "order_id"),
        Index("ix_payments_status", "status"),
    )


class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
    )

    changed_by_user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    old_status = Column(String(30), nullable=True)
    new_status = Column(String(30), nullable=False)
    note = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    order = relationship("Order", back_populates="status_history")

    __table_args__ = (
        CheckConstraint(
            "new_status IN ('pending_payment', 'paid', 'processing', "
            "'completed', 'cancelled', 'refunded')",
            name="ck_order_history_new_status",
        ),
        Index("ix_order_history_order_created", "order_id", "created_at"),
    )
