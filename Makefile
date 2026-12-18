SHELL=/bin/bash

help:
	@echo 'Makefile for EmployeeManagement                               '
	@echo '                                                              '
	@echo 'Usage:                                                        '
	@echo '    make clean              Remove python compiled files      '
	@echo '    make lint               Run ruff check and format check     '
	@echo '    make run                Run the dev server on 0.0.0.0:8000  '
	@echo '    make run-dev            Run the dev server on 0.0.0.0:8000 with DEBUG on'
	@echo '    make run-prod           Run with DEBUG off and static served (testing only)'
	@echo '    make test               Run the whole test suite               '
	@echo '    make migrate            Apply migrations to MongoDB           '
	@echo '    make admin              Create the first admin, needs EMAIL and PASSWORD'
# 	@echo '    make requirements       Install required packages         '
# 	@echo '    make requirements_dev   Install required packages to Dev  '
# 	@echo '    make unit               Run unit tests                    '
# 	@echo '    make superuser          Create admin user on Django       '
# 	@echo '    make migrate_db         Apply the migrations to db        '
# 	@echo '    make runserver          Run the application               '
	@echo '                                                              '


.PHONY: clean clean-pyc lint run run-dev run-prod test migrate admin

lint:
	uv run ruff check .
	uv run ruff format --check .

run:
	uv run python backend/manage.py runserver 0.0.0.0:8000

run-dev:
	DEBUG=True uv run python backend/manage.py runserver 0.0.0.0:8000

run-prod:
	DEBUG=False uv run python backend/manage.py runserver 0.0.0.0:8000 --insecure

test:
	uv run pytest

migrate:
	uv run python backend/manage.py migrate

admin:
	uv run python backend/manage.py create_admin --email "$(EMAIL)" --password "$(PASSWORD)"

clean-pyc:
	find . -type d -name "__pycache__" -exec rm -rf {} +
	find . -type f -name "*.py[co]" -delete

clean: clean-pyc
	rm -rf .cache .pytest_cache .ruff_cache .coverage htmlcov staticfiles












# requirements:
# 	pip install -r requirements.txt

# requirements_dev:
# 	pip install -r requirements_dev.txt


# unit:clean
# 	py.test tests/ -v


# superuser:
# 	python manage.py createsuperuser

# migrate_db:
# 	python manage.py migrate

# runserver:
# 	python manage.py runserver
