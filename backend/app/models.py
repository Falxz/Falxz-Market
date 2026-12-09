import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )
    email = Column(String(320), nullable=True)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(20), nullable=False, default="customer",
                  server_default="customer")
    is_active = Column(Boolean, nullable=False, default=True,
                       server_default=text("true"))
    email_verified = Column(Boolean, nullable=False, default=False,
                            server_default=text("false"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    oauth_accounts = relationship(
        "OAuthAccount", back_populates="user",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint(
            "role IN ('customer', 'admin', 'developer')",
            name="ck_users_role"
        ),
        Index(
            "uq_users_email_lower",
            func.lower(email),
            unique=True,
            postgresql_where=text("email IS NOT NULL"),
        ),
    )


class OAuthAccount(Base):
    __tablename__ = "oauth_accounts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4,
                server_default=text("gen_random_uuid()"))
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    provider = Column(String(20), nullable=False)
    provider_user_id = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="oauth_accounts")

    __table_args__ = (
        UniqueConstraint(
            "provider", "provider_user_id",
            name="uq_oauth_provider_identity"
        ),
        CheckConstraint(
            "provider IN ('google', 'facebook')",
            name="ck_oauth_provider"
        ),
    )


class Category(Base):
    __tablename__ = "categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4,
                server_default=text("gen_random_uuid()"))
    name = Column(String(120), nullable=False)
    slug = Column(String(140), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True,
                       server_default=text("true"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    products = relationship("Product", back_populates="category")


class Product(Base):
    __tablename__ = "products"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4,
                server_default=text("gen_random_uuid()"))
    category_id = Column(
        UUID(as_uuid=True),
        ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False,
    )
    name = Column(String(180), nullable=False)
    slug = Column(String(200), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    base_price = Column(Numeric(14, 2), nullable=False)
    delivery_type = Column(String(20), nullable=False, default="manual",
                           server_default="manual")
    status = Column(String(20), nullable=False, default="draft",
                    server_default="draft")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    category = relationship("Category", back_populates="products")
    variants = relationship(
        "ProductVariant", back_populates="product",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint("base_price >= 0", name="ck_products_price"),
        CheckConstraint(
            "delivery_type IN ('manual', 'automatic')",
            name="ck_products_delivery"
        ),
        CheckConstraint(
            "status IN ('draft', 'active', 'archived')",
            name="ck_products_status"
        ),
    )


class ProductVariant(Base):
    __tablename__ = "product_variants"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4,
                server_default=text("gen_random_uuid()"))
    product_id = Column(
        UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
    )
    name = Column(String(160), nullable=False)
    duration_days = Column(Integer, nullable=True)
    price = Column(Numeric(14, 2), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True,
                       server_default=text("true"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    product = relationship("Product", back_populates="variants")

    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_variants_price"),
        CheckConstraint(
            "duration_days IS NULL OR duration_days > 0",
            name="ck_variants_duration"
        ),
    )
from . import cart_models
from . import transaction_models
