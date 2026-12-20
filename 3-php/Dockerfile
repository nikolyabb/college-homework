FROM php:8.3-apache

RUN docker-php-ext-install pdo_mysql \
    && a2enmod rewrite \
    && sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf \
    && echo "ServerName localhost" >> /etc/apache2/apache2.conf

COPY . /var/www/html/
RUN mkdir -p /var/www/html/app/admin \
    && touch /var/www/html/app/admin/error.log \
    && chown -R www-data:www-data /var/www/html
