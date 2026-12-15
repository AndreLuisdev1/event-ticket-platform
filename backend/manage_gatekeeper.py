"""Provision dedicated gatekeepers and manage their access to sessions."""

import argparse
import asyncio
from getpass import getpass

from auth.repository import create_user
from auth.service import hash_password
from db import close_db, init_db, transaction
from scr.repository.events_repository import lock_event


async def manage(args):
    await init_db()
    try:
        if args.command == "create":
            await create_user(args.name, args.email, hash_password(args.password), "GATEKEEPER")
            return
        async with transaction() as cursor:
            event = await lock_event(cursor, args.event)
            if event is None:
                raise ValueError("Sessão não encontrada")
            if args.command == "grant" and event.cancelled_at is not None:
                raise ValueError("Sessão cancelada")
            await cursor.execute("SELECT id FROM users WHERE email = %s AND role = 'GATEKEEPER'", (args.email,))
            user = await cursor.fetchone()
            if user is None:
                raise ValueError("Conta de portaria não encontrada")
            params = (args.event, user[0])
            if args.command == "grant":
                await cursor.execute("""
                    INSERT INTO event_gatekeepers (event_id, user_id) VALUES (%s, %s)
                    ON DUPLICATE KEY UPDATE user_id = event_gatekeepers.user_id
                """, params)
            else:
                await cursor.execute("DELETE FROM event_gatekeepers WHERE event_id = %s AND user_id = %s", params)
    finally:
        await close_db()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create")
    create.add_argument("--name", required=True)
    create.add_argument("--email", required=True)
    for command in ("grant", "revoke"):
        action = commands.add_parser(command)
        action.add_argument("--email", required=True)
        action.add_argument("--event", required=True, type=int)

    args = parser.parse_args()
    from pydantic import EmailStr, TypeAdapter, ValidationError

    try:
        args.email = str(TypeAdapter(EmailStr).validate_python(args.email))
    except ValidationError:
        parser.error("E-mail inválido")
    if args.command == "create":
        args.password = getpass("Senha da conta de portaria: ")
        if len(args.password) < 12 or len(args.password.encode()) > 72:
            parser.error("Use pelo menos 12 caracteres e no máximo 72 bytes")
        if args.password != getpass("Confirme a senha: "):
            parser.error("As senhas não coincidem")
    from pymysql.err import IntegrityError

    try:
        asyncio.run(manage(args))
    except ValueError as exc:
        parser.exit(1, f"{exc}\n")
    except IntegrityError:
        parser.exit(1, "Não foi possível salvar. Confirme se o e-mail já está cadastrado.\n")
    print("Operação concluída.")


if __name__ == "__main__":
    main()
